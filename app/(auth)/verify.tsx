import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  AuthScreen,
  CountdownBadge,
  FormError,
  maskEmail,
  OtpBoxes,
  OtpBoxesHandle,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  useResendOtpMutation,
  useVerifyOtpMutation,
} from "../../lib/api/mutations/auth";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 42;

const VerifyEmail = () => {
  const styles = useThemedStyles(makeStyles);
  // resend="1": they came from the sign-in screen with an unverified email,
  // so email them a fresh code straight away
  const { email, resend } = useLocalSearchParams<{
    email?: string;
    resend?: string;
  }>();
  const verifyMutation = useVerifyOtpMutation();
  const resendMutation = useResendOtpMutation();
  const verifying = verifyMutation.isPending;
  const resending = resendMutation.isPending;
  const { show: showDialog, dialog } = useAppDialog();

  const [code, setCode] = useState<string[]>(Array(CODE_LENGTH).fill(""));
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [error, setError] = useState("");
  const otpRef = useRef<OtpBoxesHandle>(null);

  const sentOnArrival = useRef(false);
  useEffect(() => {
    if (resend !== "1" || !email || sentOnArrival.current) return;
    sentOnArrival.current = true;
    resendMutation
      .mutateAsync({ email })
      .catch((e) => setError(getErrorMessage(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const isComplete = code.every((digit) => digit.length === 1);

  const handleResend = async () => {
    if (secondsLeft > 0 || resending || !email) return;
    setError("");
    try {
      await resendMutation.mutateAsync({ email });
      setCode(Array(CODE_LENGTH).fill(""));
      otpRef.current?.focusFirst();
      setSecondsLeft(RESEND_SECONDS);
      showDialog({
        variant: "success",
        title: "Code sent",
        message: "We sent a new code to your email.",
        primaryLabel: "OK",
      });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const handleVerify = async () => {
    if (!isComplete || verifying || !email) return;
    setError("");
    try {
      const { message } = await verifyMutation.mutateAsync({
        email,
        otp: code.join(""),
      });
      showDialog({
        variant: "success",
        title: "Email verified",
        message: message || "You can now sign in.",
        primaryLabel: "Sign in",
        onPrimary: () =>
          router.replace({ pathname: "/login", params: { email } }),
      });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const canResend = secondsLeft <= 0 && !resending;

  return (
    <AuthScreen
      title="Verify email"
      subtitle={`Enter a ${CODE_LENGTH} digit code sent to ${maskEmail(email)}`}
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
        <PrimaryButton
          label="Next"
          onPress={handleVerify}
          loading={verifying}
          disabled={!isComplete}
        />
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
    </AuthScreen>
  );
};

export default VerifyEmail;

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
