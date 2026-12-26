import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import AppleSignInButton from "../../components/auth/apple-sign-in-button";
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
import { useGoogleSignIn } from "../../hooks/use-google-sign-in";
import { getErrorMessage, isApiError } from "../../lib/api/client";
import { useLoginMutation } from "../../lib/api/mutations/auth";
import { roleFromServer } from "../../lib/api/values";
import { normalizeIdentifier } from "../../lib/format";
import { getPostLoginDestination } from "../../lib/post-login-route";
import { useOnboardingStore } from "../../store/onboarding-store";
import { useUserStore } from "../../store/user-store";
import { useRole } from "../context/rolecontext";

/** The server refused the login because the email was never verified */
const isUnverifiedError = (e: unknown) =>
  isApiError(e) && /verif|otp/i.test(e.message ?? "");

const SignIn = () => {
  const styles = useThemedStyles(makeStyles);
  // after email verification the email is passed in so the user doesn't retype it
  const { email: prefillEmail } = useLocalSearchParams<{ email?: string }>();
  const loginMutation = useLoginMutation();
  const google = useGoogleSignIn();
  const submitting = loginMutation.isPending;
  const { setRole } = useRole();
  const [error, setError] = useState("");
  const [identifier, setIdentifier] = useState(prefillEmail ?? "");
  const [password, setPassword] = useState("");

  const canSubmit = identifier.trim().length > 0 && password.trim().length > 0;

  const handleSignIn = async () => {
    if (!canSubmit || submitting) return;
    setError("");
    try {
      await loginMutation.mutateAsync({
        emailOrPhoneNumber: normalizeIdentifier(identifier),
        password,
      });
      // First sign-in after onboarding: the choices were made before the account
      // existed, so save them now (skipped if the server already has them)
      const me = useUserStore.getState().profile;
      if (!me?.searchingFor && !roleFromServer(me ?? {})) {
        await useOnboardingStore.getState().syncToServer();
      }
      // the role from the server decides where the user goes (admin, landlord...)
      const { href, role } = await getPostLoginDestination();
      setRole(role);
      router.replace(href);
    } catch (e) {
      // The account exists but its email was never verified: send them to the OTP
      // screen (a fresh code is emailed there) instead of showing an error.
      if (isUnverifiedError(e)) {
        const email = identifier.trim();
        if (email.includes("@")) {
          router.push({
            pathname: "/verify",
            params: { email: email.toLowerCase(), resend: "1" },
          });
          return;
        }
        // signed in with a phone number: the code goes to their email, which we don't know
        setError(
          "Your email isn’t verified yet. Sign in with your email address to verify it.",
        );
        return;
      }
      setError(getErrorMessage(e));
    }
  };

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Enter details to continue"
      footer={
        <AuthFooter
          text="Don't have an account?"
          linkText="Sign up"
          onPress={() => router.push("/create-account")}
        />
      }
    >
      <View style={styles.fields}>
        <GlassField
          label="Email or phone"
          placeholder="jude@example.com"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
        />
        <GlassField
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          password
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <Pressable
        style={styles.forgot}
        hitSlop={8}
        onPress={() => router.push("/forgot-password")}
      >
        <Text style={styles.forgotText}>Forgot password?</Text>
      </Pressable>

      <FormError message={error || google.error} />

      <View style={styles.button}>
        <PrimaryButton
          label="Log in"
          onPress={handleSignIn}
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

      <AppleSignInButton />
    </AuthScreen>
  );
};

export default SignIn;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    fields: { marginTop: 28, gap: 14 },
    forgot: { marginTop: 22, alignSelf: "flex-start" },
    forgotText: {
      color: t.accentText,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 15,
    },
    button: { marginTop: 24 },
  });
