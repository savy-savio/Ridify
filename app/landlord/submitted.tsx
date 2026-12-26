import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { useEffect } from "react";
import { BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KycBackground, ORANGE } from "../../components/artisan/kyc-ui";
import { useVerification } from "../../components/landlord/verification-context";
import { openDocument } from "../../lib/open-document";

export default function Submitted() {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { fullName } = useVerification();

  const goToDashboard = () => router.replace("/landlarddashboard/home" as Href);
  const browse = () => {
    openDocument("https://ridify.com.ng/").catch(() => {});
  };

  // The Android back button should not return to the review screen
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      goToDashboard();
      return true;
    });
    return () => sub.remove();
  }, []);

  const firstName = fullName.trim().split(" ")[0] || fullName;

  return (
    <View style={styles.screen}>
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
            reviewing your <Text style={styles.bold}>landlord</Text> profile.
            This usually takes 24–48 hours.
          </Text>

          <View style={styles.infoCard}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={24}
              color={ORANGE}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoTitle}>
                Your verified badge is coming
              </Text>
              <Text style={styles.infoText}>
                Once approved, tenants will see that your identity has been
                checked and you can start listing and messaging.
              </Text>
            </View>
          </View>
        </View>

        <View>
          <Pressable
            onPress={goToDashboard}
            style={({ pressed }) => [
              styles.button,
              pressed && { opacity: 0.9 },
            ]}
          >
            <Text style={styles.buttonText}>Continue to dashboard</Text>
            <Feather name="chevron-right" size={18} color="#FFFFFF" />
          </Pressable>
          <Pressable
            onPress={browse}
            style={({ pressed }) => [
              styles.browseButton,
              pressed && { opacity: 0.8 },
            ]}
          >
            <Text style={styles.browseText}>Browse Ridify</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    content: {
      flex: 1,
      paddingHorizontal: 22,
      justifyContent: "space-between",
    },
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
    browseButton: {
      height: 52,
      marginTop: 12,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.08),
      borderWidth: 1,
      borderColor: t.w(0.14),
    },
    browseText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14,
      color: t.text,
    },
  });
