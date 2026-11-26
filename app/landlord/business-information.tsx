import { Href, router } from "expo-router";
import React from "react";
import {
  KycFooter,
  KycScreen,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import {
  OWNERSHIP_TYPES,
  useVerification,
} from "../../components/landlord/verification-context";

export default function BusinessInformation() {
  const {
    propertyAddress,
    setPropertyAddress,
    numberOfProperties,
    setNumberOfProperties,
    ownershipType,
    setOwnershipType,
  } = useVerification();

  const count = parseInt(numberOfProperties, 10);
  const valid =
    propertyAddress.trim().length >= 5 &&
    Number.isFinite(count) &&
    count >= 1 &&
    ownershipType.length > 0;

  return (
    <KycScreen
      heading="Landlord verification"
      step={2}
      title="Tell us about your property"
      subtitle="This helps us confirm you own or manage the properties you want to list."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/landlord/documents" as Href)}
        />
      }
    >
      <TextField
        label="Property address"
        required
        value={propertyAddress}
        onChangeText={setPropertyAddress}
        placeholder="e.g. 15 Ikate Road, Lekki"
        autoCapitalize="words"
      />
      <TextField
        label="Number of properties"
        required
        value={numberOfProperties}
        onChangeText={(t) => setNumberOfProperties(t.replace(/\D/g, "").slice(0, 3))}
        placeholder="e.g. 3"
        keyboardType="number-pad"
        maxLength={3}
      />
      <SelectField
        label="Ownership type"
        required
        value={ownershipType}
        placeholder="Select ownership type"
        options={OWNERSHIP_TYPES}
        onSelect={setOwnershipType}
      />
    </KycScreen>
  );
}