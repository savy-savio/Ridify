import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  KycFooter,
  KycScreen,
  ORANGE,
} from "../../components/artisan/kyc-ui";
import { useVerification } from "../../components/employer/verification-context";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useSubmitAgencyKyc } from "../../lib/api/queries/agency";
import { useSubmitEmployerKyc } from "../../lib/api/queries/employer";
import { useRole } from "../context/rolecontext";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** A tappable row: tapping it takes the user back to fix that detail */
const Row = ({
  label,
  value,
  onPress,
  last,
}: {
  label: string;
  value: string;
  onPress: () => void;
  last?: boolean;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, last && { borderBottomWidth: 0 }]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
      <Feather name="chevron-right" size={18} color={t.w(0.62)} />
    </Pressable>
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

export default function Review() {
  const styles = useThemedStyles(makeStyles);
  const v = useVerification();
  const { setRole } = useRole();
  const submitEmployer = useSubmitEmployerKyc();
  const submitAgency = useSubmitAgencyKyc();
  const submitting = submitEmployer.isPending || submitAgency.isPending;
  const { show: showDialog, dialog } = useAppDialog();

  const {
    accountType,
    fullName,
    jobTitle,
    workEmail,
    phone,
    companyName,
    registrationNumber,
    registeredAddress,
    website,
    orgSize,
    idImage,
    businessDoc,
    selfieUri,
    confirmed,
    setConfirmed,
  } = v;

  const isAgency = accountType === "agency";
  const typeLabel = isAgency ? "Job agency" : "Employer";
  const edit = (path: string) => router.navigate(path as Href);

  const submit = async () => {
    if (!confirmed || submitting) return;
    if (!idImage || !businessDoc || !selfieUri) {
      showDialog({
        variant: "warning",
        title: "Missing documents",
        message:
          "Please add your ID, your business registration document and a selfie first.",
        primaryLabel: "OK",
      });
      return;
    }
    try {
      if (isAgency) {
        // POST /api/v1/agency/jobAgencyKyc
        await submitAgency.mutateAsync({
          fullLegalName: fullName,
          jobTitle,
          workEmail,
          phoneNumber: phone,
          companyName,
          registrationNumber,
          registrationAddress: registeredAddress,
          companyWebsite: website,
          organizationSizeLabel: orgSize,
          identification: idImage,
          selfie: { uri: selfieUri },
          businessDocument: businessDoc,
        });
      } else {
        // POST /api/v1/hr/employerKyc
        await submitEmployer.mutateAsync({
          fullLegalName: fullName,
          jobTitle,
          workEmail,
          companyName,
          registrationNumber,
          registeredAddress,
          companyWebsite: website,
          organizationSizeLabel: orgSize,
          identification: idImage,
          selfie: { uri: selfieUri },
          businessDocument: businessDoc,
        });
      }
      setRole("employer");
      router.replace("/employer/submitted" as Href);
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
      heading="Verification"
      showSupport
      step={4}
      title="Review and submit"
      subtitle="Check that your information is correct before sending it to our verification team."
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
      {/* Profile & organisation */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="users" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>Profile & organisation</Text>
          <Pressable
            onPress={() => edit("/employer/personal-information")}
            hitSlop={10}
          >
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <Row
          label="Applicant"
          value={fullName}
          onPress={() => edit("/employer/personal-information")}
        />
        <Row
          label="Job title"
          value={jobTitle}
          onPress={() => edit("/employer/personal-information")}
        />
        <Row
          label="Account type"
          value={typeLabel}
          onPress={() => edit("/employer/personal-information")}
        />
        <Row
          label="Organisation"
          value={companyName}
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Registration no."
          value={registrationNumber}
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Size"
          value={orgSize}
          onPress={() => edit("/employer/organization")}
          last
        />
      </View>

      {/* Verification checks */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="shield" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>Verification checks</Text>
          <Pressable onPress={() => edit("/employer/documents")} hitSlop={10}>
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <View style={{ padding: 18, gap: 14 }}>
          <CheckLine text="Government ID uploaded" />
          <CheckLine text="Business registration uploaded" />
          <CheckLine text="Live selfie completed" />
          <CheckLine text="Contact channels verified" />
        </View>
      </View>

      {/* Consent */}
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
          I confirm these details are accurate and consent to identity and
          business verification under the{" "}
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