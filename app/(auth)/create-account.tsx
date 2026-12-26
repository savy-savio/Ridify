import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  AuthFooter,
  AuthScreen,
  FormError,
  GlassButton,
  GlassField,
  GoogleIcon,
  OrDivider,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import AppleSignInButton from "../../components/auth/apple-sign-in-button";
import { getErrorMessage } from "../../lib/api/client";
import {
  isValidEmail,
  isValidFullName,
  isValidPhone,
  normalizePhone,
} from "../../lib/format";
import { useRegisterMutation } from "../../lib/api/mutations/auth";
import { useGoogleSignIn } from "../../hooks/use-google-sign-in";
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const CreateAccount = () => {
  const styles = useThemedStyles(makeStyles)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const registerMutation = useRegisterMutation();
  const google = useGoogleSignIn();
  const submitting = registerMutation.isPending;

  const canSubmit =
    fullName.trim().length > 0 &&
    email.trim().length > 0 &&
    phone.trim().length > 0 &&
    password.trim().length >= 8;

  const handleCreate = async () => {
    if (!canSubmit || submitting) return;

    if (!isValidFullName(fullName)) {
      setError("Enter your first and last name");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Enter a valid email address");
      return;
    }
    if (!isValidPhone(phone)) {
      setError("Enter a valid Nigerian phone number");
      return;
    }

    setError("");
    try {
      const cleanEmail = email.trim().toLowerCase();
      await registerMutation.mutateAsync({
        fullName: fullName.trim().replace(/\s+/g, " "),
        email: cleanEmail,
        phoneNumber: normalizePhone(phone),
        password,
      });
      router.push({ pathname: "/verify", params: { email: cleanEmail } });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <AuthScreen
      title="Create account"
      subtitle="Enter details to create an account"
      footer={
        <AuthFooter
          text="Already have an account?"
          linkText="Log in"
          onPress={() => router.push("/login")}
        />
      }
    >
      <View style={styles.fields}>
        <GlassField
          label="Full name"
          placeholder="Jude Okafor"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />
        <GlassField
          label="Email address"
          placeholder="jude@example.com"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <GlassField
          label="Phone number"
          placeholder="+234 800 000 0000"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <GlassField
          label="Password"
          placeholder="Min. 8 characters"
          value={password}
          onChangeText={setPassword}
          password
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <Text style={styles.terms}>
        By clicking “Create an account”, you agree to our terms and conditions
        and privacy policy
      </Text>

      <FormError message={error || google.error} />

      <View style={styles.button}>
        <PrimaryButton
          label="Create an account"
          onPress={handleCreate}
          loading={submitting}
          disabled={!canSubmit}
        />
      </View>

      <OrDivider />

      <GlassButton
        label={google.loading ? "Connecting…" : "Continue with Google"}
        icon={<GoogleIcon />}
        onPress={google.signIn}
      />

      <AppleSignInButton mode="signup" />
    </AuthScreen>
  );
};

export default CreateAccount;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  fields: { marginTop: 24, gap: 14 },
  terms: {
    marginTop: 18,
    color: t.w(0.7),
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    lineHeight: 21,
  },
  button: { marginTop: 22 },
});