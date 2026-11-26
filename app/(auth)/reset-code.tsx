import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CountdownBadge,
  FormError,
  maskEmail,
  OtpBoxes,
  OtpBoxesHandle,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import ForgotShell from "../../components/auth/forgot-shell";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useForgotPasswordMutation } from "../../lib/api/mutations/auth";
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

/**
 * There is no separate "check the code" step: the code is checked when the
 * new password is saved. So this screen only collects the digits and passes
 * them on to the next screen.
 */
const ResetCode = () => {
  const styles = useThemedStyles(makeStyles)
  const { email } = useLocalSearchParams<{ email?: string }>();
  const forgotMutation = useForgotPasswordMutation();
  const resending = forgotMutation.isPending;
  const { show: showDialog, dialog } = useAppDialog();

  const [code, setCode] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [error, setError] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const otpRef = useRef<OtpBoxesHandle>(null);

  // Resend cooldown (a code was just sent)
  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const isComplete = code.every((digit) => digit.length === 1);

  const handleContinue = () => {
    if (!isComplete) {
      setError(`Enter the ${CODE_LENGTH}-digit code`);
      return;
    }
    router.push({
      pathname: "/new-password",
      params: { email: email ?? "", otp: code.join("") },
    } as Href);
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || resending || !email) return;
    try {
      await forgotMutation.mutateAsync({ email });
      setCode(Array(CODE_LENGTH).fill(""));
      setError("");
      otpRef.current?.focusFirst();
      setSecondsLeft(RESEND_SECONDS);
      showDialog({
        variant: "success",
        title: "Code sent",
        message: "We sent you a new reset code.",
        primaryLabel: "OK",
      });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const canResend = secondsLeft <= 0 && !resending;

  return (
    <ForgotShell
      title="Check your email"
      subtitle={`Enter the ${CODE_LENGTH} digit code sent to ${maskEmail(email)}`}
      headerRight={
        secondsLeft > 0 ? (
          <CountdownBadge seconds={secondsLeft} total={RESEND_SECONDS} />
        ) : undefined
      }
    >
      <View style={styles.otp}>
        <OtpBoxes
          ref={otpRef}
          value={code}
          onChange={(next) => {
            setCode(next);
            if (error) setError("");
          }}
          autoFocus
          hasError={!!error}
        />
      </View>

      <FormError message={error} />

      <View style={styles.button}>
        <PrimaryButton label="Next" onPress={handleContinue} disabled={!isComplete} />
      </View>

      <Text style={styles.resendRow}>
        Didn’t receive the code?{" "}
        <Text
          style={[styles.resendLink, !canResend && styles.resendWaiting]}
          onPress={canResend ? handleResend : undefined}
        >
          {resending ? "Sending..." : "Resend"}
        </Text>
      </Text>

      {dialog}
    </ForgotShell>
  );
};

export default ResetCode;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  otp: { marginTop: 24 },
  button: { marginTop: 20 },
  resendRow: {
    marginTop: 26,
    textAlign: "center",
    color: t.w(0.8),
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
  },
  resendLink: {
    color: t.accentText,
    fontFamily: "PlusJakartaSans-SemiBold",
    textDecorationLine: "underline",
  },
  resendWaiting: {
    color: t.w(0.35),
    textDecorationLine: "none",
  },
});