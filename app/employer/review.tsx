import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { KycFooter, KycScreen, ORANGE } from "../../components/artisan/kyc-ui";
import {
  COMPANY_TYPES,
  INDUSTRIES,
  ROLES_IN_COMPANY,
  useVerification,
  valueOfLabel,
} from "../../components/employer/verification-context";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import type { KycExtras } from "../../lib/api/kyc-extras";
import { useSubmitAgencyKyc } from "../../lib/api/queries/agency";
import { useSubmitEmployerKyc } from "../../lib/api/queries/employer";
import { useRole } from "../context/rolecontext";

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
    extra,
  } = v;

  const isAgency = accountType === "agency";
  const typeLabel = isAgency ? "Job agency" : "Employer";
  const edit = (path: string) => router.navigate(path as Href);

  const submit = async () => {
    if (!confirmed || submitting) return;
    // the company logo is optional for employers (job agencies still need one)
    if (
      !idImage ||
      !businessDoc ||
      !selfieUri ||
      (isAgency && !extra.companyLogo)
    ) {
      showDialog({
        variant: "warning",
        title: "Missing documents",
        message: isAgency
          ? "Please add your ID, your business registration document, your company logo and a selfie first."
          : "Please add your ID, your business registration document and a selfie first.",
        primaryLabel: "OK",
      });
      return;
    }
    // The new company details (sent once the backend accepts them)
    const extras: KycExtras = {
      roleInCompany: valueOfLabel(ROLES_IN_COMPANY, extra.roleInCompany),
      companyType: valueOfLabel(COMPANY_TYPES, extra.companyType),
      companyTypeOther: extra.companyTypeOther,
      industry: valueOfLabel(INDUSTRIES, extra.industry),
      industryOther: extra.industryOther,
      yearFounded: extra.yearFounded,
      companyDescription: extra.about,
      country: extra.country,
      state: extra.stateName,
      city: extra.city,
      officeAddress: extra.officeAddress,
      companyPhone: extra.companyPhone,
      companyEmail: extra.companyEmail,
      linkedinUrl: extra.linkedinUrl,
      instagramUrl: extra.instagramUrl,
      xUrl: extra.xUrl,
      taxId: extra.taxId,
      hiringCategories: extra.hiringCategories,
      acceptedTerms: confirmed,
      companyLogo: extra.companyLogo as NonNullable<typeof extra.companyLogo>, // checked above for agencies
      proofOfAddress: extra.proofOfAddress ?? undefined,
    };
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
          extras,
        });
      } else {
        // POST /api/v1/hr/employerKyc
        await submitEmployer.mutateAsync({
          fullLegalName: fullName,
          jobTitle,
          roleInCompany: extras.roleInCompany,
          companyEmail: extra.companyEmail,
          // the account phone number from step 1 (falls back to the company phone)
          phoneNumber: phone || extra.companyPhone,
          companyName,
          companyType: extras.companyType,
          industry: extras.industry, // "other" is a value the server accepts
          yearFounded: extra.yearFounded,
          aboutTheCompany: extra.about,
          registrationNumber,
          taxId: extra.taxId,
          organizationSizeLabel: orgSize,
          officeAddress: extra.officeAddress,
          city: extra.city,
          state: extra.stateName,
          country: extra.country,
          companyWebsite: website,
          linkedIn: extra.linkedinUrl,
          instagram: extra.instagramUrl,
          xTwitter: extra.xUrl,
          whatDoYouHireFor: extra.hiringCategories.join(", "),
          identification: idImage,
          selfie: { uri: selfieUri },
          businessDocument: businessDoc,
          companyLogo: extra.companyLogo ?? undefined,
          proofOfAddress: extra.proofOfAddress ?? undefined,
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

      {/* Company profile (the new details) */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Feather name="briefcase" size={20} color={ORANGE} />
          <Text style={styles.cardTitle}>Company profile</Text>
          <Pressable
            onPress={() => edit("/employer/organization")}
            hitSlop={10}
          >
            <Text style={styles.edit}>Edit</Text>
          </Pressable>
        </View>
        <Row
          label="Your role"
          value={extra.roleInCompany}
          onPress={() => edit("/employer/personal-information")}
        />
        <Row
          label="Company type"
          value={
            extra.companyType === "Other"
              ? extra.companyTypeOther
              : extra.companyType
          }
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Industry"
          value={
            extra.industry === "Other" ? extra.industryOther : extra.industry
          }
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Location"
          value={[extra.city, extra.stateName, extra.country]
            .filter(Boolean)
            .join(", ")}
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Company phone"
          value={extra.companyPhone}
          onPress={() => edit("/employer/organization")}
        />
        <Row
          label="Company email"
          value={extra.companyEmail}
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
          <CheckLine text="Company logo uploaded" />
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
