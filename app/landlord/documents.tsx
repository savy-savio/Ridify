import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useVerification } from "../../components/landlord/verification-context";
import { useUserStore } from "../../store/user-store";
import {
  KycFooter,
  KycScreen,
  ORANGE,
  } from "../../components/artisan/kyc-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const MAX_ID_BYTES = 5 * 1024 * 1024; // 5MB

// The pop-up fades out first, then the phone's camera or photo picker opens.
// (Opening them while the pop-up is still closing can fail on iPhones.)
const afterDialogCloses = (fn: () => void) => setTimeout(fn, 300);

export default function Documents() {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { show: showDialog, dialog } = useAppDialog();
  const { idImage, setIdImage, selfieUri } = useVerification();
  const profile = useUserStore((s) => s.profile);
  // phone and email were verified when the account was created
  const phone = profile?.phoneNumber ? String(profile.phoneNumber) : "";
  const email = profile?.email ?? "";
  const valid = !!idImage && !!selfieUri;

  const accept = (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > MAX_ID_BYTES) {
      showDialog({
        variant: "warning",
        title: "File too large",
        message: "Please choose an ID image under 5MB.",
        primaryLabel: "OK",
      });
      return;
    }
    setIdImage({
      uri: asset.uri,
      name: asset.fileName ?? "government-id.jpg",
    });
  };

  const fromGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (!res.canceled && res.assets[0]) accept(res.assets[0]);
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open photos",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  const fromCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showDialog({
          variant: "warning",
          title: "Camera access needed",
          message:
            "Allow camera access in your phone settings to photograph your ID.",
          primaryLabel: "OK",
        });
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.85,
      });
      if (!res.canceled && res.assets[0]) accept(res.assets[0]);
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open the camera",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  // "Take a photo" is the main button, "Choose from gallery" the second one,
  // and the X (or tapping outside) cancels.
  const chooseId = () =>
    showDialog({
      variant: "info",
      title: "Upload your ID",
      message: "How would you like to add it?",
      primaryLabel: "Take a photo",
      // not returned on purpose, so the pop-up closes right away
      onPrimary: () => {
        afterDialogCloses(fromCamera);
      },
      secondaryLabel: "Choose from gallery",
      onSecondary: () => afterDialogCloses(fromGallery),
      showClose: true,
    });

  const startSelfie = () => router.push("/landlord/selfie" as Href);

  return (
    <KycScreen
      heading="Landlord verification"
      step={3}
      title="Verify your identity"
      subtitle="A verified badge helps tenants know they are dealing with a trusted landlord."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/landlord/review" as Href)}
        />
      }
    >
      {/* Government ID */}
      <Pressable
        onPress={chooseId}
        style={[styles.idCard, idImage ? styles.idCardDone : styles.idCardEmpty]}
      >
        {idImage ? (
          <Image
            source={{ uri: idImage.uri }}
            style={styles.idThumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.iconTile, { backgroundColor: t.w(0.1) }]}>
            <Feather name="file-text" size={22} color={t.text} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Government-issued ID</Text>
          {idImage ? (
            <View style={styles.doneRow}>
              <Feather name="check-circle" size={13} color={t.green} />
              <Text style={styles.doneText} numberOfLines={1}>
                Uploaded
              </Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              NIN, passport or driver&apos;s licence · Max 5MB
            </Text>
          )}
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{idImage ? "Replace" : "Upload"}</Text>
        </View>
      </Pressable>

      {/* Live selfie */}
      <Pressable
        onPress={startSelfie}
        style={[styles.selfieCard, selfieUri && styles.selfieCardDone]}
      >
        {selfieUri ? (
          <Image
            source={{ uri: selfieUri }}
            style={styles.selfieThumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.iconTile, { backgroundColor: "rgba(255,133,0,0.16)" }]}>
            <Feather name="camera" size={22} color={ORANGE} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Take a live selfie</Text>
          {selfieUri ? (
            <View style={styles.doneRow}>
              <Feather name="check-circle" size={13} color={t.green} />
              <Text style={styles.doneText}>Selfie captured</Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              Make sure your face is clearly visible
            </Text>
          )}
        </View>
        <Text style={styles.startText}>{selfieUri ? "Retake" : "Start"}</Text>
      </Pressable>

      {/* Verified contact details (verified when the account was created) */}
      <View style={styles.contactRow}>
        <Feather name="phone" size={20} color={t.text} />
        <View style={{ flex: 1 }}>
          <Text style={styles.contactTitle}>Phone verified</Text>
          <Text style={styles.contactSub}>{phone || "Not added"}</Text>
        </View>
        <View style={styles.verifiedDot}>
          <Feather name="check" size={14} color={t.green} />
        </View>
      </View>

      <View style={styles.contactRow}>
        <Feather name="mail" size={20} color={t.text} />
        <View style={{ flex: 1 }}>
          <Text style={styles.contactTitle}>Email verified</Text>
          <Text style={styles.contactSub}>{email || "Not added"}</Text>
        </View>
        <View style={styles.verifiedDot}>
          <Feather name="check" size={14} color={t.green} />
        </View>
      </View>

      {dialog}
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  idCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 24,
    backgroundColor: t.card,
    marginBottom: 14,
  },
  idCardEmpty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: t.w(0.35),
  },
  idCardDone: { borderWidth: 1, borderColor: "rgba(52,211,153,0.5)" },
  selfieCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: t.w(0.14),
    backgroundColor: t.card,
    marginBottom: 18,
  },
  selfieCardDone: { borderColor: "rgba(52,211,153,0.5)" },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  idThumb: { width: 52, height: 52, borderRadius: 14 },
  selfieThumb: { width: 52, height: 52, borderRadius: 26 },
  cardTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  cardSub: {
    marginTop: 5,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    lineHeight: 17,
    color: t.w(0.62),
  },
  doneRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  doneText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 12,
    color: t.green,
  },
  pill: {
    borderWidth: 1,
    borderColor: t.w(0.25),
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: t.w(0.06),
  },
  pillText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    color: t.text,
  },
  startText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.accentText,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: t.card,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginBottom: 12,
  },
  contactTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.text,
  },
  contactSub: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 11,
    color: t.w(0.62),
  },
  verifiedDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: t.greenSoft,
    alignItems: "center",
    justifyContent: "center",
  },
});