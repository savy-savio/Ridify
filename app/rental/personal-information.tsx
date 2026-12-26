import { Href, router } from "expo-router";
import React, { useEffect } from "react";
import {
  KycFooter,
  KycScreen,
  TextField,
} from "../../components/artisan/kyc-ui";
import { useKyc } from "../../components/rental/kyc-context";
import { useUserStore } from "../../store/user-store";

const digits = (v: string) => v.replace(/\D/g, "");

export default function RentalPersonalInformation() {
  const { fullName, setFullName, phone, setPhone, email, setEmail, city, setCity } =
    useKyc();
  const profile = useUserStore((s) => s.profile);

  // Fill in what we already know from the account
  const accountPhone = profile?.phoneNumber ? String(profile.phoneNumber) : "";
  const accountEmail = profile?.email ?? "";
  const phoneLocked = !!accountPhone;
  const emailLocked = !!accountEmail;

  useEffect(() => {
    if (!fullName && profile?.fullName) setFullName(profile.fullName);
    if (accountPhone && phone !== accountPhone) setPhone(accountPhone);
    if (accountEmail && email !== accountEmail) setEmail(accountEmail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const valid =
    fullName.trim().length >= 3 &&
    digits(phone).length >= 10 &&
    /\S+@\S+\.\S+/.test(email.trim()) &&
    city.trim().length >= 2;

  return (
    <KycScreen
      step={1}
      heading="Rental owner verification"
      backFallback={"/role/rentalroleselection" as Href}
      title="Tell us about yourself"
      subtitle="Use your legal details so we can verify your identity and help renters trust your listings."
      footer={
        <KycFooter
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/rental/business-information" as Href)}
        />
      }
    >
      <TextField
        label="Full legal name"
        required
        value={fullName}
        onChangeText={setFullName}
        placeholder="e.g. Chinedu Okafor"
        autoCapitalize="words"
        autoComplete="name"
      />
      <TextField
        label="Phone number"
        required
        value={phoneLocked ? accountPhone : phone}
        onChangeText={setPhone}
        locked={phoneLocked}
        placeholder="+234 800 000 0000"
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <TextField
        label="Email address"
        required
        value={emailLocked ? accountEmail : email}
        onChangeText={setEmail}
        locked={emailLocked}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <TextField
        label="City / location"
        required
        value={city}
        onChangeText={setCity}
        placeholder="e.g. Ikeja, Lagos"
        autoCapitalize="words"
      />
    </KycScreen>
  );
}