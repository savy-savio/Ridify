import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  FieldLabel,
  KycFooter,
  KycScreen,
  ORANGE,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import {
  ACCOUNT_TYPES,
  labelsOf,
  ROLES_IN_COMPANY,
  useVerification,
} from "../../components/employer/verification-context";
import { isValidEmail, isValidPhone } from "../../lib/format";
import { useUserStore } from "../../store/user-store";

export default function PersonalInformation() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const {
    accountType,
    setAccountType,
    fullName,
    setFullName,
    jobTitle,
    setJobTitle,
    workEmail,
    setWorkEmail,
    phone,
    setPhone,
    extra,
    setExtra,
  } = useVerification();
  const profile = useUserStore((s) => s.profile);

  // Fill in what we already know from the account
  useEffect(() => {
    if (!fullName && profile?.fullName) setFullName(profile.fullName);
    if (!workEmail && profile?.email) setWorkEmail(profile.email);
    if (!phone && profile?.phoneNumber) setPhone(String(profile.phoneNumber));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const emailError =
    workEmail.length > 0 && !isValidEmail(workEmail)
      ? "Enter a valid work email"
      : "";
  const phoneError =
    phone.length > 0 && !isValidPhone(phone)
      ? "Enter a valid Nigerian phone number"
      : "";

  const valid =
    fullName.trim().length >= 3 &&
    jobTitle.trim().length >= 2 &&
    extra.roleInCompany.length > 0 &&
    // the work email is only needed for job agencies (employers give a company email later)
    (accountType !== "agency" || isValidEmail(workEmail)) &&
    isValidPhone(phone);

  return (
    <KycScreen
      heading="Verification"
      backFallback={"/role/workroleselection" as Href}
      showSupport
      step={1}
      title="Tell us about yourself"
      subtitle="Start by choosing how you hire and sharing your contact details."
      footer={
        <KycFooter
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/employer/organization" as Href)}
        />
      }
    >
      <FieldLabel label="I am verifying as" />
      <View style={styles.types}>
        {ACCOUNT_TYPES.map((type) => {
          const selected = accountType === type.id;
          return (
            <Pressable
              key={type.id}
              onPress={() => setAccountType(type.id)}
              style={[styles.typeCard, selected && styles.typeCardOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <View style={[styles.typeIcon, selected && styles.typeIconOn]}>
                {type.id === "employer" ? (
                  <MaterialCommunityIcons
                    name="office-building-outline"
                    size={22}
                    color={selected ? ORANGE : t.text}
                  />
                ) : (
                  <Feather
                    name="users"
                    size={22}
                    color={selected ? ORANGE : t.text}
                  />
                )}
              </View>
              <View style={[styles.radio, selected && styles.radioOn]}>
                {selected && <Feather name="check" size={13} color="#FFFFFF" />}
              </View>
              <Text style={styles.typeTitle}>{type.title}</Text>
              <Text style={styles.typeDesc}>{type.description}</Text>
            </Pressable>
          );
        })}
      </View>

      <TextField
        label="Full legal name"
        required
        value={fullName}
        onChangeText={setFullName}
        placeholder="e.g. Ada Okafor"
        autoCapitalize="words"
        autoComplete="name"
      />
      <TextField
        label="Job title"
        required
        value={jobTitle}
        onChangeText={setJobTitle}
        placeholder="e.g. HR Manager"
        autoCapitalize="words"
      />
      <SelectField
        label="Your role in the company"
        required
        value={extra.roleInCompany}
        placeholder="Select your role"
        options={labelsOf(ROLES_IN_COMPANY)}
        onSelect={(v) => setExtra({ roleInCompany: v })}
      />
      {accountType === "agency" && (
        <TextField
          label="Work email"
          required
          value={workEmail}
          onChangeText={setWorkEmail}
          placeholder="you@company.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          error={emailError}
        />
      )}
      <TextField
        label="Phone number"
        required
        value={phone}
        onChangeText={setPhone}
        placeholder="+234 800 000 0000"
        keyboardType="phone-pad"
        error={phoneError}
      />
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    types: { gap: 14, marginBottom: 26 },
    typeCard: {
      padding: 18,
      borderRadius: 22,
      borderWidth: 1.5,
      borderColor: t.w(0.14),
      backgroundColor: t.card,
    },
    typeCardOn: {
      borderColor: ORANGE,
      backgroundColor: "rgba(255,133,0,0.10)",
    },
    typeIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.1),
      marginBottom: 16,
    },
    typeIconOn: { backgroundColor: "rgba(255,133,0,0.18)" },
    radio: {
      position: "absolute",
      top: 18,
      right: 18,
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1.5,
      borderColor: t.w(0.35),
    },
    radioOn: { backgroundColor: ORANGE, borderColor: ORANGE },
    typeTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    typeDesc: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
  });
