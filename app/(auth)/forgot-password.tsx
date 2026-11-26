import { Href, router } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { GlassField, PrimaryButton } from "../../components/auth/auth-ui";
import ForgotShell from "../../components/auth/forgot-shell";
import { getErrorMessage } from "../../lib/api/client";
import { isValidEmail } from "../../lib/format";
import { useForgotPasswordMutation } from "../../lib/api/mutations/auth";

const ForgotPassword = () => {
  const forgotMutation = useForgotPasswordMutation();
  const sending = forgotMutation.isPending;

  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  const handleSend = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!isValidEmail(trimmed)) {
      setError("Enter a valid email address");
      return;
    }
    if (sending) return;
    setError("");
    try {
      await forgotMutation.mutateAsync({ email: trimmed });
      router.push({
        pathname: "/reset-code",
        params: { email: trimmed },
      } as Href);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <ForgotShell
      title="Forgot password?"
      subtitle="Enter your email and we’ll send you a reset code."
    >
      <View style={styles.field}>
        <GlassField
          label="Email address"
          placeholder="jude@example.com"
          value={email}
          onChangeText={(t) => {
            setEmail(t);
            if (error) setError("");
          }}
          error={error}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
      </View>

      <View style={styles.button}>
        <PrimaryButton label="Send reset code" onPress={handleSend} loading={sending} />
      </View>
    </ForgotShell>
  );
};

export default ForgotPassword;

const styles = StyleSheet.create({
  field: { marginTop: 28 },
  button: { marginTop: 24 },
});