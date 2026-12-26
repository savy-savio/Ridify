import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  KycFooter,
  KycScreen,
  ORANGE,
} from "../../components/artisan/kyc-ui";
import { useKyc } from "../../components/rental/kyc-context";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  ensureRentalOwnerRole,
  isNotRentalOwnerError,
} from "../../lib/ensure-rental-owner";
import { useSubmitRentalKyc } from "../../lib/api/queries/rental";
import { useRole } from "../context/rolecontext";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const Row = ({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
      <Feather name="check" size={18} color={t.green} />
    </View>
  );
};

const CheckLine = ({ text }: { text: string }) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.checkLine}>
      <Feather name="check" size={16} color={t.green} />
      <Text style={styles.checkText}>{text}</Text>
    </View>
  );
};

export default function RentalReview() {
  const styles = useThemedStyles(makeStyles);
  const kyc = useKyc();
  const { setRole } = useRole();
  const submitKyc = useSubmitRentalKyc();
  const submitting = submitKyc.isPending;
  const { show: showDialog, dialog } = useAppDialog();

  const {
    fullName,
    phone,
    email,
    city,
    years,
    availability,
    about,
    idImage,
    selfieUri,
    confirmed,
    setConfirmed,
  } = kyc;

  const edit = (path: string) => router.navigate(path as Href);

  const submit = async () => {
    if (!confirmed || submitting) return;
    if (!idImage || !selfieUri) {
      showDialog({
        variant: "warning",
        title: "Missing documents",
        message: "Please add your ID and a selfie first.",
        primaryLabel: "OK",
      });
      return;
    }
    const send = () =>
      submitKyc.mutateAsync({
        fullLegalName: fullName,
        phoneNumber: phone,
        email,
        cityOrLocation: city,
        yearsLabel: years,
        availabilityLabel: availability,
        aboutYourWork: about,
        identification: idImage,
        selfie: { uri: selfieUri },
      });
    try {
      try {
        await send();
      } catch (first) {
        // "Only rental owners can submit KYC": this account's owner role was never
        // saved on the server. Save it now, then try again once.
        if (!isNotRentalOwnerError(first)) throw first;
        await ensureRentalOwnerRole();
        await send();
      }
      setRole("owner");
      router.replace("/rental/submitted" as Href);
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not submit",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  return (
    <KycScreen
      step={4}
      heading="Rental owner verification"
      backFallback={"/role/rentalroleselection" as Href}
      title="Review your profile"
      subtitle="Check your information before submitting it for verification."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Submit for verification"
          disabled={!confirmed}
          loading={submitting}
          onNext={submit}
        />
      }
    >
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="users" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>Owner profile</Text>
          <Pressable
            onPress={() => edit("/rental/personal-information")}
            hitSlop={10}
          >
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <Row label="Full name" value={fullName} />
        <Row label="Phone" value={phone} />
        <Row label="Email" value={email} />
        <Row label="Location" value={city} />
        <Row label="Years in business" value={years} />
        <Row label="Availability" value={availability} last />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="briefcase" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>About your work</Text>
          <Pressable
            onPress={() => edit("/rental/business-information")}
            hitSlop={10}
          >
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <Text style={styles.about}>{about}</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="shield" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>Verification checks</Text>
          <Pressable onPress={() => edit("/rental/identity")} hitSlop={10}>
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <View style={{ padding: 18, gap: 14 }}>
          <CheckLine text="Identification uploaded" />
          <CheckLine text="Live selfie completed" />
          <CheckLine text="Contact details verified" />
        </View>
      </View>

      <Pressable
        style={styles.consent}
        onPress={() => setConfirmed(!confirmed)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: confirmed }}
      >
        <View style={[styles.box, confirmed && styles.boxOn]}>
          {confirmed && <Feather name="check" size={16} color="#FFFFFF" />}
        </View>
        <Text style={styles.consentText}>
          I confirm these details are accurate and consent to identity
          verification under the{" "}
          <Text style={styles.consentLink}>Privacy Policy</Text>.
        </Text>
      </Pressable>

      {dialog}
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.w(0.04),
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.w(0.12),
      overflow: "hidden",
      marginBottom: 16,
    },
    cardHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.card,
      paddingHorizontal: 18,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.08),
    },
    cardTitle: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    edit: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.accentText,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 18,
      paddingVertical: 19,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.07),
    },
    rowLabel: {
      width: "36%",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
    rowValue: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
      paddingRight: 10,
    },
    about: {
      padding: 18,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 20,
      color: t.text,
    },
    checkLine: { flexDirection: "row", alignItems: "center", gap: 12 },
    checkText: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.text,
    },
    consent: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 14,
      marginTop: 6,
      paddingHorizontal: 4,
    },
    box: {
      width: 26,
      height: 26,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: t.w(0.4),
      backgroundColor: t.w(0.05),
      alignItems: "center",
      justifyContent: "center",
      marginTop: 1,
    },
    boxOn: { backgroundColor: ORANGE, borderColor: ORANGE },
    consentText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 19,
      color: t.w(0.62),
    },
    consentLink: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },
  });