import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  FormError,
  GlassField,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import ForgotShell from "../../components/auth/forgot-shell";
import { getErrorMessage } from "../../lib/api/client";
import { useResetPasswordMutation } from "../../lib/api/mutations/auth";

const MIN_LENGTH = 8;

type Errors = { next?: string; confirm?: string };

const NewPassword = () => {
  const { email, otp } = useLocalSearchParams<{ email?: string; otp?: string }>();
  const resetMutation = useResetPasswordMutation();
  const saving = resetMutation.isPending;

  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");

  const handleReset = async () => {
    const result: Errors = {};
    if (next.length < MIN_LENGTH) {
      result.next = `Use at least ${MIN_LENGTH} characters`;
    }
    if (confirm !== next) {
      result.confirm = "Passwords do not match";
    }
    setErrors(result);
    setFormError("");
    if (Object.keys(result).length > 0 || saving) return;

    try {
      await resetMutation.mutateAsync({
        email: email ?? "",
        otp: otp ?? "",
        newPassword: next,
      });
      router.replace("/password-updated" as Href);
    } catch (e) {
      // e.g. wrong or expired code: the user can go back and re-enter it
      setFormError(getErrorMessage(e));
    }
  };

  return (
    <ForgotShell
      title="Create new password"
      subtitle="Choose a strong password you haven’t used before."
    >
      <View style={styles.fields}>
        <GlassField
          label="New password"
          placeholder="Min. 8 characters"
          value={next}
          onChangeText={(t) => {
            setNext(t);
            if (errors.next) setErrors((p) => ({ ...p, next: undefined }));
          }}
          error={errors.next}
          password
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
        />
        <GlassField
          label="Confirm password"
          placeholder="Repeat password"
          value={confirm}
          onChangeText={(t) => {
            setConfirm(t);
            if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }));
          }}
          error={errors.confirm}
          password
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          returnKeyType="done"
          onSubmitEditing={handleReset}
        />
      </View>

      <FormError message={formError} />

      <View style={styles.button}>
        <PrimaryButton label="Reset password" onPress={handleReset} loading={saving} />
      </View>
    </ForgotShell>
  );
};

export default NewPassword;

const styles = StyleSheet.create({
  fields: { marginTop: 28, gap: 14 },
  button: { marginTop: 24 },
});