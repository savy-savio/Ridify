import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import {
  // Chip,
  KycFooter,
  KycScreen,
  ORANGE,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import {
  COMPANY_TYPES,
  INDUSTRIES,
  labelsOf,
  ORG_SIZES,
  useVerification,
} from "../../components/employer/verification-context";
// import { ARTISAN_CATEGORIES } from "../../lib/artisan-categories";
import { isValidEmail, isValidPhone } from "../../lib/format";

const ABOUT_MAX = 300;
const URL_RE = /^(https?:\/\/)?[^\s/]+\.[^\s/]{2,}.*$/i;

/** A small heading that groups the fields below it */
const SectionTitle = ({ title, hint }: { title: string; hint?: string }) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!hint && <Text style={styles.sectionHint}>{hint}</Text>}
    </View>
  );
};

export default function Organisation() {
  const styles = useThemedStyles(makeStyles);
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
    extra,
    setExtra,
  } = useVerification();

  const isAgency = accountType === "agency";
  const thisYear = new Date().getFullYear();

  // the website is optional, but if it is filled it should look like a web address
  const websiteError =
    website.trim().length > 0 && !URL_RE.test(website.trim())
      ? "Enter a valid website, e.g. https://company.com"
      : "";

  const urlError = (value: string) =>
    value.trim().length > 0 && !URL_RE.test(value.trim())
      ? "Enter a valid link"
      : "";
  const linkedinError = urlError(extra.linkedinUrl);
  const instagramError = urlError(extra.instagramUrl);
  const xError = urlError(extra.xUrl);

  const year = Number(extra.yearFounded);
  const yearError =
    extra.yearFounded.length > 0 &&
    (!/^\d{4}$/.test(extra.yearFounded) || year < 1900 || year > thisYear)
      ? `Enter a year between 1900 and ${thisYear}`
      : "";

  const emailError =
    extra.companyEmail.length > 0 && !isValidEmail(extra.companyEmail)
      ? "Enter a valid company email"
      : "";
  const phoneError =
    extra.companyPhone.length > 0 && !isValidPhone(extra.companyPhone)
      ? "Enter a valid Nigerian phone number"
      : "";

  const typeIsOther = extra.companyType === "Other";
  const industryIsOther = extra.industry === "Other";

  // const toggleCategory = (id: string) =>
  //   setExtra({
  //     hiringCategories: extra.hiringCategories.includes(id)
  //       ? extra.hiringCategories.filter((c) => c !== id)
  //       : [...extra.hiringCategories, id],
  //   });

  const valid =
    companyName.trim().length >= 2 &&
    registrationNumber.trim().length >= 3 &&
    // employers send the office address; agencies still send the registered address
    (isAgency
      ? registeredAddress.trim().length >= 5
      : extra.officeAddress.trim().length >= 5) &&
    !websiteError &&
    orgSize.length > 0 &&
    extra.companyType.length > 0 &&
    (!typeIsOther || extra.companyTypeOther.trim().length >= 2) &&
    extra.industry.length > 0 &&
    (!industryIsOther || extra.industryOther.trim().length >= 2) &&
    !yearError &&
    extra.about.trim().length >= 20 &&
    extra.country.trim().length >= 2 &&
    extra.stateName.trim().length >= 2 &&
    extra.city.trim().length >= 2 &&
    isValidPhone(extra.companyPhone) &&
    isValidEmail(extra.companyEmail) &&
    !linkedinError &&
    !instagramError &&
    !xError;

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

      {/* ---------------- Company profile ---------------- */}
      <SectionTitle
        title="Company profile"
        hint="Job seekers see your company name, type, industry and description."
      />
      <TextField
        label={isAgency ? "Agency name" : "Company name"}
        required
        value={companyName}
        onChangeText={setCompanyName}
        placeholder="e.g. Acme Nigeria Ltd"
        autoCapitalize="words"
      />
      <SelectField
        label="Company type"
        required
        value={extra.companyType}
        placeholder="Select company type"
        options={labelsOf(COMPANY_TYPES)}
        onSelect={(v) => setExtra({ companyType: v })}
      />
      {typeIsOther && (
        <TextField
          label="Specify company type"
          required
          value={extra.companyTypeOther}
          onChangeText={(v) => setExtra({ companyTypeOther: v })}
          placeholder="e.g. Cooperative society"
          autoCapitalize="words"
        />
      )}
      <SelectField
        label="Industry"
        required
        value={extra.industry}
        placeholder="Select industry"
        options={labelsOf(INDUSTRIES)}
        onSelect={(v) => setExtra({ industry: v })}
      />
      {industryIsOther && (
        <TextField
          label="Specify industry"
          required
          value={extra.industryOther}
          onChangeText={(v) => setExtra({ industryOther: v })}
          placeholder="e.g. Waste management"
          autoCapitalize="words"
        />
      )}
      <TextField
        label="Year founded"
        value={extra.yearFounded}
        onChangeText={(v) =>
          setExtra({ yearFounded: v.replace(/[^0-9]/g, "").slice(0, 4) })
        }
        placeholder="e.g. 2018"
        keyboardType="number-pad"
        error={yearError}
      />
      <SelectField
        label="Organisation size"
        required
        value={orgSize}
        placeholder="Select team size"
        options={ORG_SIZES}
        onSelect={setOrgSize}
      />
      <TextField
        label="About the company"
        required
        value={extra.about}
        onChangeText={(v) => setExtra({ about: v.slice(0, ABOUT_MAX) })}
        placeholder="What does your company do? (a few sentences)"
        multiline
        maxLength={ABOUT_MAX}
        style={styles.multiline}
        textAlignVertical="top"
      />
      <Text style={styles.counter}>
        {extra.about.length}/{ABOUT_MAX}
      </Text>

      {/* ---------------- Registration ---------------- */}
      <SectionTitle title="Registration" />
      <TextField
        label="Registration number"
        required
        value={registrationNumber}
        onChangeText={setRegistrationNumber}
        placeholder="e.g. RC 1234567"
        autoCapitalize="characters"
      />
      <TextField
        label="Tax ID (TIN)"
        value={extra.taxId}
        onChangeText={(v) => setExtra({ taxId: v })}
        placeholder="Optional"
        autoCapitalize="characters"
      />

      {/* ---------------- Location ---------------- */}
      <SectionTitle
        title="Location"
        hint="Used to show jobs near the right people."
      />
      {isAgency && (
        <TextField
          label="Registered address"
          required
          value={registeredAddress}
          onChangeText={setRegisteredAddress}
          placeholder="Street, city, state"
          autoCapitalize="words"
        />
      )}
      <TextField
        label="Country"
        required
        value={extra.country}
        onChangeText={(v) => setExtra({ country: v })}
        placeholder="Nigeria"
        autoCapitalize="words"
      />
      <TextField
        label="State"
        required
        value={extra.stateName}
        onChangeText={(v) => setExtra({ stateName: v })}
        placeholder="e.g. Lagos"
        autoCapitalize="words"
      />
      <TextField
        label="City"
        required
        value={extra.city}
        onChangeText={(v) => setExtra({ city: v })}
        placeholder="e.g. Lekki"
        autoCapitalize="words"
      />
      <TextField
        label="Office address"
        required={!isAgency}
        value={extra.officeAddress}
        onChangeText={(v) => setExtra({ officeAddress: v })}
        placeholder={
          isAgency
            ? "Only if different from the registered address"
            : "Street, area"
        }
        autoCapitalize="words"
      />

      {/* ---------------- Contact ---------------- */}
      <SectionTitle
        title="Company contact"
        hint="Kept private. Only our verification team sees these."
      />
      <TextField
        label="Company phone"
        required
        value={extra.companyPhone}
        onChangeText={(v) => setExtra({ companyPhone: v })}
        placeholder="+234 800 000 0000"
        keyboardType="phone-pad"
        error={phoneError}
      />
      <TextField
        label="Company email"
        required
        value={extra.companyEmail}
        onChangeText={(v) => setExtra({ companyEmail: v })}
        placeholder="info@company.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={emailError}
      />

      {/* ---------------- Online presence ---------------- */}
      <SectionTitle title="Online presence" hint="Optional" />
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
      <TextField
        label="LinkedIn"
        value={extra.linkedinUrl}
        onChangeText={(v) => setExtra({ linkedinUrl: v })}
        placeholder="https://linkedin.com/company/..."
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={linkedinError}
      />
      <TextField
        label="Instagram"
        value={extra.instagramUrl}
        onChangeText={(v) => setExtra({ instagramUrl: v })}
        placeholder="https://instagram.com/..."
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={instagramError}
      />
      <TextField
        label="X (Twitter)"
        value={extra.xUrl}
        onChangeText={(v) => setExtra({ xUrl: v })}
        placeholder="https://x.com/..."
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
        error={xError}
      />

      {/* ---------------- What they hire for ---------------- */}
      {/* <SectionTitle
        title="What do you hire for?"
        hint="Optional. Pick all that apply."
      />
      <View style={styles.chips}>
        {ARTISAN_CATEGORIES.map((c) => (
          <Chip
            key={c.id}
            label={c.label}
            selected={extra.hiringCategories.includes(c.api)}
            onPress={() => toggleCategory(c.api)}
          />
        ))}
      </View> */}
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
    sectionHead: { marginTop: 10, marginBottom: 16 },
    sectionTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    sectionHint: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.w(0.62),
    },
    multiline: { minHeight: 110, paddingTop: 14 },
    counter: {
      marginTop: -10,
      marginBottom: 14,
      textAlign: "right",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.w(0.5),
    },
    chips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginBottom: 10,
    },
  });
