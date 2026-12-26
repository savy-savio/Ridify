import { Href, router } from "expo-router";
import React from "react";
import { StyleSheet, Text } from "react-native";
import {
  KycFooter,
  KycScreen,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import {
  AVAILABILITY,
  YEARS,
  useKyc,
} from "../../components/rental/kyc-context";
import { useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const MAX_ABOUT = 400;

export default function RentalBusinessInformation() {
  const styles = useThemedStyles(makeStyles);
  const { years, setYears, availability, setAvailability, about, setAbout } =
    useKyc();

  const valid = !!years && !!availability && about.trim().length >= 10;

  return (
    <KycScreen
      step={2}
      heading="Rental owner verification"
      backFallback={"/role/rentalroleselection" as Href}
      title="About your rental business"
      subtitle="Tell renters what you rent out and how available you are."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/rental/identity" as Href)}
        />
      }
    >
      <SelectField
        label="Years in business"
        required
        value={years}
        placeholder="Select years in business"
        options={YEARS}
        onSelect={setYears}
      />
      <SelectField
        label="Availability"
        required
        value={availability}
        placeholder="Select availability"
        options={AVAILABILITY}
        onSelect={setAvailability}
      />
      <TextField
        label="About your work"
        required
        value={about}
        onChangeText={setAbout}
        placeholder="Briefly describe the cars, equipment or items you rent out"
        multiline
        maxLength={MAX_ABOUT}
        textAlignVertical="top"
        style={{ minHeight: 96 }}
      />
      <Text style={styles.counter}>
        {about.length}/{MAX_ABOUT}
      </Text>
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    counter: {
      marginTop: -14,
      marginBottom: 18,
      textAlign: "right",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
  });