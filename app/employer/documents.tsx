import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { KycFooter, KycScreen, ORANGE } from "../../components/artisan/kyc-ui";
import {
  PickedDoc,
  useVerification,
} from "../../components/employer/verification-context";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useUserStore } from "../../store/user-store";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB

// The pop-up fades out first, then the phone's camera or photo picker opens.
// (Opening them while the pop-up is still closing can fail on iPhones.)
const afterDialogCloses = (fn: () => void) => setTimeout(fn, 300);

type ShowDialog = ReturnType<typeof useAppDialog>["show"];

/**
 * Lets the user take a photo or pick one from the gallery, checks the size, then hands it back.
 * "Take a photo" is the main button, "Choose from gallery" the second one,
 * and the X (or tapping outside) cancels.
 */
const pickDocument = (
  showDialog: ShowDialog,
  title: string,
  fallbackName: string,
  onPicked: (doc: PickedDoc) => void,
) => {
  const accept = (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > MAX_BYTES) {
      showDialog({
        variant: "warning",
        title: "File too large",
        message: "Please choose an image under 5MB.",
        primaryLabel: "OK",
      });
      return;
    }
    onPicked({ uri: asset.uri, name: asset.fileName ?? fallbackName });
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
            "Allow camera access in your phone settings to take the photo.",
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

  showDialog({
    variant: "info",
    title,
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
};

export default function Documents() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const {
    accountType,
    idImage,
    setIdImage,
    businessDoc,
    setBusinessDoc,
    selfieUri,
    extra,
    setExtra,
  } = useVerification();
  const profile = useUserStore((s) => s.profile);
  // phone and email were verified when the account was created
  const phone = profile?.phoneNumber ? String(profile.phoneNumber) : "";
  const email = profile?.email ?? "";
  // the company logo is optional for employers (job agencies still need one)
  const valid =
    !!idImage &&
    !!businessDoc &&
    !!selfieUri &&
    (accountType !== "agency" || !!extra.companyLogo);

  return (
    <KycScreen
      heading="Verification"
      showSupport
      step={3}
      title="Verify your identity"
      subtitle="Upload clear, valid documents. Your information is only used for verification."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/employer/review" as Href)}
        />
      }
    >
      {/* Government ID */}
      <Pressable
        onPress={() =>
          pickDocument(
            showDialog,
            "Upload your ID",
            "government-id.jpg",
            setIdImage,
          )
        }
        style={[
          styles.docCard,
          idImage ? styles.docCardDone : styles.docCardEmpty,
        ]}
      >
        {idImage ? (
          <Image
            source={{ uri: idImage.uri }}
            style={styles.thumb}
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
              <Text style={styles.doneText}>Uploaded</Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              National ID, passport or driver&apos;s licence · Max 5MB
            </Text>
          )}
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{idImage ? "Replace" : "Upload"}</Text>
        </View>
      </Pressable>

      {/* Business registration document */}
      <Pressable
        onPress={() =>
          pickDocument(
            showDialog,
            "Upload your business document",
            "business-registration.jpg",
            setBusinessDoc,
          )
        }
        style={[
          styles.docCard,
          businessDoc ? styles.docCardDone : styles.docCardEmpty,
        ]}
      >
        {businessDoc ? (
          <Image
            source={{ uri: businessDoc.uri }}
            style={styles.thumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.iconTile, { backgroundColor: t.w(0.1) }]}>
            <MaterialCommunityIcons
              name="office-building-outline"
              size={22}
              color={t.text}
            />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Business registration document</Text>
          {businessDoc ? (
            <View style={styles.doneRow}>
              <Feather name="check-circle" size={13} color={t.green} />
              <Text style={styles.doneText}>Uploaded</Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              CAC certificate or equivalent · JPG or PNG photo · Max 5MB
            </Text>
          )}
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>
            {businessDoc ? "Replace" : "Upload"}
          </Text>
        </View>
      </Pressable>

      {/* Company logo (shown to job seekers) */}
      <Pressable
        onPress={() =>
          pickDocument(
            showDialog,
            "Upload your company logo",
            "company-logo.jpg",
            (doc) => setExtra({ companyLogo: doc }),
          )
        }
        style={[
          styles.docCard,
          extra.companyLogo ? styles.docCardDone : styles.docCardEmpty,
        ]}
      >
        {extra.companyLogo ? (
          <Image
            source={{ uri: extra.companyLogo.uri }}
            style={styles.thumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.iconTile, { backgroundColor: t.w(0.1) }]}>
            <Feather name="image" size={22} color={t.text} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Company logo</Text>
          {extra.companyLogo ? (
            <View style={styles.doneRow}>
              <Feather name="check-circle" size={13} color={t.green} />
              <Text style={styles.doneText}>Uploaded</Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              Shown on your job posts · Square image works best · JPG or PNG ·
              Max 5MB
            </Text>
          )}
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>
            {extra.companyLogo ? "Replace" : "Upload"}
          </Text>
        </View>
      </Pressable>

      {/* Proof of address (optional) */}
      <Pressable
        onPress={() =>
          pickDocument(
            showDialog,
            "Upload proof of address",
            "proof-of-address.jpg",
            (doc) => setExtra({ proofOfAddress: doc }),
          )
        }
        style={[
          styles.docCard,
          extra.proofOfAddress ? styles.docCardDone : styles.docCardEmpty,
        ]}
      >
        {extra.proofOfAddress ? (
          <Image
            source={{ uri: extra.proofOfAddress.uri }}
            style={styles.thumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.iconTile, { backgroundColor: t.w(0.1) }]}>
            <Feather name="map-pin" size={22} color={t.text} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>Proof of address (optional)</Text>
          {extra.proofOfAddress ? (
            <View style={styles.doneRow}>
              <Feather name="check-circle" size={13} color={t.green} />
              <Text style={styles.doneText}>Uploaded</Text>
            </View>
          ) : (
            <Text style={styles.cardSub}>
              Utility bill or bank letter · JPG or PNG photo · Max 5MB
            </Text>
          )}
        </View>
        <View style={styles.pill}>
          <Text style={styles.pillText}>
            {extra.proofOfAddress ? "Replace" : "Upload"}
          </Text>
        </View>
      </Pressable>

      {/* Live selfie */}
      <Pressable
        onPress={() => router.push("/employer/selfie" as Href)}
        style={[styles.selfieCard, selfieUri && styles.selfieCardDone]}
      >
        {selfieUri ? (
          <Image
            source={{ uri: selfieUri }}
            style={styles.selfieThumb}
            contentFit="cover"
          />
        ) : (
          <View
            style={[
              styles.iconTile,
              { backgroundColor: "rgba(255,133,0,0.16)" },
            ]}
          >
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
    docCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 18,
      borderRadius: 24,
      backgroundColor: t.card,
      marginBottom: 14,
    },
    docCardEmpty: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: t.w(0.35),
    },
    docCardDone: { borderWidth: 1, borderColor: "rgba(52,211,153,0.5)" },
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
    thumb: { width: 52, height: 52, borderRadius: 14 },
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
    doneRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 6,
    },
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
