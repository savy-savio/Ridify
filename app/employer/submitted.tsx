import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import React, { useEffect } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KycBackground,
  ORANGE,
  } from "../../components/artisan/kyc-ui";
import { useVerification } from "../../components/employer/verification-context";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

type StepState = "done" | "active" | "todo";

const STEPS: { n: number; title: string; sub: string; state: StepState }[] = [
  { n: 1, title: "Application submitted", sub: "Just now", state: "done" },
  {
    n: 2,
    title: "Identity and business review",
    sub: "Usually within 24–48 hours",
    state: "active",
  },
  {
    n: 3,
    title: "Start hiring",
    sub: "Post jobs and contact candidates",
    state: "todo",
  },
];

export default function Submitted() {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const insets = useSafeAreaInsets();
  const { companyName, reset } = useVerification();

  const goToDashboard = () => router.replace("/employerdashboard/home" as Href);

  const another = () => {
    reset();
    router.replace("/employer/personal-information" as Href);
  };

  // The Android back button should not return to the review screen
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      goToDashboard();
      return true;
    });
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.screen}>
      <KycBackground />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.center}>
          <View style={styles.iconTile}>
            <Feather name="clock" size={40} color={ORANGE} />
          </View>

          <Text style={styles.eyebrow}>SUBMISSION RECEIVED</Text>
          <Text style={styles.title}>Verification is underway</Text>

          <Text style={styles.message}>
            Thanks for verifying{" "}
            <Text style={styles.bold}>{companyName.trim() || "your organisation"}</Text>.
            Our trust team usually reviews employer applications within 24–48
            hours.
          </Text>
        </View>

        {/* What happens next */}
        <View style={styles.timeline}>
          {STEPS.map((step, index) => {
            const last = index === STEPS.length - 1;
            return (
              <View key={step.n} style={styles.stepRow}>
                <View style={styles.stepLeft}>
                  <View
                    style={[
                      styles.stepCircle,
                      step.state === "done" && styles.circleDone,
                      step.state === "active" && styles.circleActive,
                    ]}
                  >
                    {step.state === "done" ? (
                      <Feather name="check" size={16} color="#FFFFFF" />
                    ) : (
                      <Text
                        style={[
                          styles.stepNumber,
                          step.state === "active" && { color: "#FFFFFF" },
                        ]}
                      >
                        {step.n}
                      </Text>
                    )}
                  </View>
                  {!last && <View style={styles.stepLine} />}
                </View>
                <View style={[styles.stepText, !last && { paddingBottom: 24 }]}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.stepSub}>{step.sub}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.infoCard}>
          <Feather name="mail" size={22} color={ORANGE} />
          <View style={{ flex: 1 }}>
            <Text style={styles.infoTitle}>We&apos;ll keep you updated</Text>
            <Text style={styles.infoText}>
              You&apos;ll receive an email as soon as your account is approved.
            </Text>
          </View>
        </View>

        <Pressable
          onPress={goToDashboard}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.buttonText}>Return to dashboard</Text>
          <Feather name="chevron-right" size={18} color="#FFFFFF" />
        </Pressable>

        <Pressable onPress={another} hitSlop={10} style={styles.anotherWrap}>
          <Text style={styles.another}>Submit another verification</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  content: { flexGrow: 1, paddingHorizontal: 22 },
  center: { alignItems: "center" },
  iconTile: {
    width: 92,
    height: 92,
    borderRadius: 30,
    backgroundColor: "rgba(255,133,0,0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
  },
  eyebrow: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    letterSpacing: 1.8,
    color: t.accentText,
  },
  title: {
    marginTop: 14,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.5,
    color: t.text,
  },
  message: {
    marginTop: 14,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    lineHeight: 22,
    color: t.w(0.62),
    paddingHorizontal: 6,
  },
  bold: { fontFamily: "PlusJakartaSans-Bold", color: t.text },

  timeline: { marginTop: 34, paddingHorizontal: 6 },
  stepRow: { flexDirection: "row", gap: 16 },
  stepLeft: { width: 34, alignItems: "center" },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: t.w(0.3),
    backgroundColor: t.w(0.05),
  },
  circleDone: { backgroundColor: t.green, borderColor: t.green },
  circleActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  stepNumber: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.w(0.62),
  },
  stepLine: {
    flex: 1,
    width: 2,
    marginVertical: 4,
    borderRadius: 1,
    backgroundColor: t.w(0.16),
  },
  stepText: { flex: 1, paddingTop: 2 },
  stepTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 14,
    color: t.text,
  },
  stepSub: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },

  infoCard: {
    marginTop: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: t.w(0.07),
    borderWidth: 1,
    borderColor: t.w(0.12),
    borderRadius: 20,
    padding: 18,
  },
  infoTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.text,
  },
  infoText: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: t.w(0.62),
  },

  button: {
    height: 60,
    marginTop: 26,
    borderRadius: 18,
    backgroundColor: ORANGE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  buttonText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  anotherWrap: { alignSelf: "center", marginTop: 18 },
  another: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    color: t.accentText,
  },
});
