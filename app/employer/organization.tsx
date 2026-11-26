import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  KycFooter,
  KycScreen,
  ORANGE,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import {
  ORG_SIZES,
  useVerification,
} from "../../components/employer/verification-context";
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

export default function Organisation() {
  const styles = useThemedStyles(makeStyles)
  const {
    accountType,
    companyName,
    setCompanyName,
    registrationNumber,
    setRegistrationNumber,
    registeredAddress,
    setRegisteredAddress,
    website,
    setWebsite,
    orgSize,
    setOrgSize,
  } = useVerification();

  const isAgency = accountType === "agency";

  // the website is optional, but if it is filled it should look like a web address
  const websiteError =
    website.trim().length > 0 && !/^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}.*$/i.test(website.trim())
      ? "Enter a valid website, e.g. https://company.com"
      : "";

  const valid =
    companyName.trim().length >= 2 &&
    registrationNumber.trim().length >= 3 &&
    registeredAddress.trim().length >= 5 &&
    !websiteError &&
    orgSize.length > 0;

  return (
    <KycScreen
      heading="Verification"
      showSupport
      step={2}
      title="Your organisation"
      subtitle="These details help candidates know they are speaking with a legitimate hiring team."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/employer/documents" as Href)}
        />
      }
    >
      {/* What we check */}
      <View style={styles.banner}>
        <View style={styles.bannerIcon}>
          <MaterialCommunityIcons
            name="office-building-outline"
            size={22}
            color={ORANGE}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>
            {isAgency ? "Agency verification" : "Direct employer verification"}
          </Text>
          <Text style={styles.bannerText}>
            {isAgency
              ? "We’ll verify your agency and that you’re authorised to recruit on behalf of clients."
              : "We’ll verify that you’re authorised to hire for this organisation."}
          </Text>
        </View>
      </View>

      <TextField
        label={isAgency ? "Agency name" : "Company name"}
        required
        value={companyName}
        onChangeText={setCompanyName}
        placeholder="e.g. Acme Nigeria Ltd"
        autoCapitalize="words"
      />
      <TextField
        label="Registration number"
        required
        value={registrationNumber}
        onChangeText={setRegistrationNumber}
        placeholder="e.g. RC 1234567"
        autoCapitalize="characters"
      />
      <TextField
        label="Registered address"
        required
        value={registeredAddress}
        onChangeText={setRegisteredAddress}
        placeholder="Street, city, state"
        autoCapitalize="words"
      />
      <TextField
        label="Company website"
        value={website}
        onChangeText={setWebsite}
        placeholder="https://company.com"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={websiteError}
      />
      <SelectField
        label="Organisation size"
        required
        value={orgSize}
        placeholder="Select team size"
        options={ORG_SIZES}
        onSelect={setOrgSize}
      />
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    marginBottom: 26,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,133,0,0.28)",
    backgroundColor: "rgba(255,133,0,0.08)",
  },
  bannerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  bannerTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.text,
  },
  bannerText: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: t.w(0.62),
  },
});
