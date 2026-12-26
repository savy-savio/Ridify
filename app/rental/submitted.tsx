import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import React, { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKyc } from "../../components/rental/kyc-context";
import { useRentalKyc } from "../../lib/api/queries/rental";
import {
  KycBackground,
  ORANGE,
  } from "../../components/artisan/kyc-ui";
import { useRole } from "../context/rolecontext";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

export default function RentalSubmitted() {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const insets = useSafeAreaInsets();
  const { fullName: formName } = useKyc();
  // after an app restart the form is empty, so fall back to the saved KYC
  const { data: savedKyc } = useRentalKyc();
  const fullName = formName || savedKyc?.fullLegalName || "";
  const { setRole } = useRole();

  const goToJobs = () => {
    setRole("owner");
    router.replace("/rentaldashboard/home" as Href);
  };

  // The Android back button should not return to the review screen
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      goToJobs();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstName = fullName.trim().split(" ")[0] || fullName;

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} />
      <KycBackground />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
      >
        <View style={styles.center}>
          <View style={styles.iconTile}>
            <Feather name="clock" size={40} color={ORANGE} />
          </View>

          <Text style={styles.eyebrow}>PROFILE SUBMITTED</Text>
          <Text style={styles.title}>Your verification is underway</Text>

          <Text style={styles.message}>
            Thanks, <Text style={styles.bold}>{firstName}</Text>. We&apos;re
            reviewing your{" "}
            <Text style={styles.bold}>rental owner</Text> profile. This
            usually takes 24–48 hours.
          </Text>

          <View style={styles.infoCard}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={24}
              color={ORANGE}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>Your verified badge is coming</Text>
              <Text style={styles.infoText}>
                Once approved, renters will see that your identity has been
                checked.
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={goToJobs}
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.9 }]}
        >
          <Text style={styles.buttonText}>Go to rentals</Text>
          <Feather name="chevron-right" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  content: { flex: 1, paddingHorizontal: 22, justifyContent: "space-between" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  iconTile: {
    width: 92,
    height: 92,
    borderRadius: 30,
    backgroundColor: "rgba(255,133,0,0.16)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 30,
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
    marginTop: 16,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
    lineHeight: 24,
    color: t.w(0.62),
    paddingHorizontal: 6,
  },
  bold: { fontFamily: "PlusJakartaSans-Bold", color: t.text },
  infoCard: {
    marginTop: 30,
    width: "100%",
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
});