import { Href, router } from "expo-router";
import React, { useEffect } from "react";
import {
  KycFooter,
  KycScreen,
  TextField,
} from "../../components/artisan/kyc-ui";
import { useVerification } from "../../components/landlord/verification-context";
import { useUserStore } from "../../store/user-store";

/** "DD/MM/YYYY" -> a real date, or null */
const parseDob = (value: string): Date | null => {
  if (value.length !== 10) return null;
  const [d, m, y] = value.split("/").map(Number);
  const date = new Date(y, m - 1, d);
  const real =
    date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  return real && y > 1900 ? date : null;
};

const ageOf = (born: Date) => {
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const birthdayPassed =
    now.getMonth() > born.getMonth() ||
    (now.getMonth() === born.getMonth() && now.getDate() >= born.getDate());
  if (!birthdayPassed) age -= 1;
  return age;
};

export default function PersonalInformation() {
  const { fullName, setFullName, dob, setDob, homeAddress, setHomeAddress, city, setCity } =
    useVerification();
  const profile = useUserStore((s) => s.profile);

  // Fill in the name we already know from the account
  useEffect(() => {
    if (!fullName && profile?.fullName) setFullName(profile.fullName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const handleDobChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 8);
    let formatted = digits;
    if (digits.length > 2) formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    if (digits.length > 4)
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    setDob(formatted);
  };

  const born = parseDob(dob);
  let dobError = "";
  if (dob.length === 10) {
    if (!born) dobError = "Enter a real date, e.g. 25/12/1985";
    else if (ageOf(born) < 18) dobError = "You must be 18 or older";
  }

  const valid =
    fullName.trim().length >= 3 &&
    !!born &&
    !dobError &&
    homeAddress.trim().length >= 5 &&
    city.trim().length >= 2;

  return (
    <KycScreen
      heading="Landlord verification"
      backFallback={"/role/homeroleselection" as Href}
      step={1}
      title="Tell us about yourself"
      subtitle="Use your legal details so we can verify your identity and help tenants trust your listings."
      footer={
        <KycFooter
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/landlord/business-information" as Href)}
        />
      }
    >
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
        label="Date of birth"
        required
        value={dob}
        onChangeText={handleDobChange}
        placeholder="DD/MM/YYYY"
        keyboardType="number-pad"
        maxLength={10}
        error={dobError}
      />
      <TextField
        label="Home address"
        required
        value={homeAddress}
        onChangeText={setHomeAddress}
        placeholder="e.g. 12 Admiralty Way, Lekki"
        autoCapitalize="words"
      />
      <TextField
        label="City"
        required
        value={city}
        onChangeText={setCity}
        placeholder="e.g. Lagos"
        autoCapitalize="words"
      />
    </KycScreen>
  );
}