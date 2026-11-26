import { Feather, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useLandlordKyc } from "../../lib/api/queries/landlord";
import { formatPhoneDisplay } from "../../lib/format";
import { useAuthStore } from "../../store/auth-store";
import { useUserStore } from "../../store/user-store";
import { useChats } from "../context/chatcontext";
import { useListings } from "../context/listingscontext";
import { useProfile } from "../context/profilecontext";
import { useRole } from "../context/rolecontext";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'
import { firstImage } from "../../lib/image";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

type VerificationState = "verified" | "review" | "none";

interface MenuItem {
  id: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  route?: string;
}

const ACCOUNT_ITEMS: MenuItem[] = [
  {
    id: "personal",
    label: "Personal information",
    icon: "user",
    route: "/profile/personal-information",
  },
  {
    id: "listings",
    label: "My listings",
    icon: "home",
    route: "/landlarddashboard/listings",
  },
  { id: "verification", label: "Verification", icon: "shield" },
];

const PREFERENCE_ITEMS: MenuItem[] = [
  {
    id: "settings",
    label: "App settings",
    icon: "settings",
    route: "/profile/app-settings",
  },
  {
    id: "security",
    label: "Security & privacy",
    icon: "lock",
    route: "/profile/security",
  },
];

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "L";

/* ------------------------------- Screen ------------------------------- */
const LandlordProfile = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const profile = useUserStore((s) => s.profile);
  const fetchProfile = useUserStore((s) => s.fetchProfile);
  const hasToken = useAuthStore((s) => !!s.token);
  const logout = useAuthStore((s) => s.signOut);

  const { clearListings } = useListings();
  const { clearConversations } = useChats();
  const { resetProfile } = useProfile();
  const { setRole } = useRole();
  const { show: showDialog, dialog } = useAppDialog();

  const { data: kyc, refetch } = useLandlordKyc();
  const verification: VerificationState = kyc?.kycVerified
    ? "verified"
    : kyc
      ? "review"
      : "none";

  const name = profile?.fullName || "Your profile";

  // Refresh the details and the verification status every time this tab opens
  useFocusEffect(
    useCallback(() => {
      if (hasToken) fetchProfile().catch(() => {});
      refetch();
    }, [hasToken, fetchProfile, refetch]),
  );

  const startVerification = () =>
    router.push("/landlord/personalinformation" as Href);

  const handleVerificationRow = () => {
    if (verification === "none") return startVerification();
    showDialog(
      verification === "verified"
        ? {
            variant: "success",
            title: "You’re verified",
            message: "Tenants can see your trusted badge.",
            primaryLabel: "Great",
          }
        : {
            variant: "info",
            title: "Verification in review",
            message: "We’re checking your documents. This usually takes 24–48 hours.",
            primaryLabel: "OK",
          },
    );
  };

  const handleLogout = () => {
    showDialog({
      variant: "warning",
      title: "Log out?",
      message: "You will need to sign in again to use Ridify.",
      primaryLabel: "Log out",
      primaryDestructive: true,
      onPrimary: () => {
        logout();
        // clear this account's data from the phone
        clearListings();
        clearConversations();
        resetProfile();
        setRole(null);
        if (router.canDismiss()) router.dismissAll();
        router.replace("/login");
      },
      secondaryLabel: "Cancel",
    });
  };

  const renderItem = (item: MenuItem, index: number, total: number) => {
    const isVerificationRow = item.id === "verification";
    return (
      <Pressable
        key={item.id}
        style={({ pressed }) => [
          styles.listRow,
          index === total - 1 && styles.listRowLast,
          pressed && { opacity: 0.8 },
        ]}
        onPress={() =>
          isVerificationRow
            ? handleVerificationRow()
            : router.navigate(item.route as Href)
        }
      >
        <View style={styles.listIconCircle}>
          <Feather name={item.icon} size={17} color={ORANGE} />
        </View>
        <Text style={styles.listLabel}>{item.label}</Text>
        {isVerificationRow && verification !== "none" ? (
          <View
            style={[
              styles.statusPill,
              verification === "verified" ? styles.pillGreen : styles.pillOrange,
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                { color: verification === "verified" ? t.green : t.accentText },
              ]}
            >
              {verification === "verified" ? "Verified" : "In review"}
            </Text>
          </View>
        ) : (
          <Feather name="chevron-right" size={18} color={t.w(0.45)} />
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Profile</Text>
            <Text style={styles.subtitle}>Manage your landlord account</Text>
          </View>

          {/* Profile card */}
          <View style={styles.profileCard}>
            <View style={styles.profileRow}>
              <View style={styles.avatarWrapper}>
                {firstImage(profile?.image) ? (
                  <Image source={{ uri: firstImage(profile?.image) }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                  </View>
                )}
                <Pressable
                  style={styles.editAvatarButton}
                  onPress={() => router.push("/profile/personal-information" as Href)}
                  accessibilityLabel="Edit profile photo"
                >
                  <Feather name="camera" size={13} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.profileInfo}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  {verification === "verified" && (
                    <Feather name="check-circle" size={15} color={t.blue} />
                  )}
                </View>
                {profile ? (
                  <>
                    <Text style={styles.contactText} numberOfLines={1}>
                      {profile.email}
                    </Text>
                    <Text style={styles.contactText} numberOfLines={1}>
                      {formatPhoneDisplay(profile.phoneNumber)}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.contactText}>Loading your details…</Text>
                )}
                <View style={styles.rolePill}>
                  <Feather name="home" size={11} color={ORANGE} />
                  <Text style={styles.rolePillText}>Landlord</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Verification status */}
          <View style={styles.verifyCard}>
            <View
              style={[
                styles.verifyIcon,
                {
                  backgroundColor:
                    verification === "verified"
                      ? t.greenSoft
                      : "rgba(255,133,0,0.18)",
                },
              ]}
            >
              <Feather
                name={verification === "review" ? "clock" : "shield"}
                size={20}
                color={verification === "verified" ? t.green : ORANGE}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.verifyTitle}>
                {verification === "verified"
                  ? "Verified landlord"
                  : verification === "review"
                    ? "Verification in review"
                    : "Get verified"}
              </Text>
              <Text style={styles.verifyText}>
                {verification === "verified"
                  ? "Tenants see your trusted badge on every listing."
                  : verification === "review"
                    ? "We’re checking your documents. This usually takes 24–48 hours."
                    : "Verify your identity to earn a trusted badge and win tenants’ trust."}
              </Text>
            </View>
            {verification === "none" && (
              <Pressable
                style={({ pressed }) => [styles.verifyButton, pressed && { opacity: 0.9 }]}
                onPress={startVerification}
              >
                <Text style={styles.verifyButtonText}>Verify</Text>
              </Pressable>
            )}
          </View>

          {/* Subscription */}
          <Pressable
            style={styles.subscriptionBanner}
            onPress={() => router.push("/data/subscription" as Href)}
          >
            <LinearGradient
              colors={["#2B3652", "#3A3140", "#7A4A22"]}
              locations={[0, 0.62, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={styles.subscriptionGradient}
            >
              <View style={styles.subscriptionIcon}>
                <Ionicons name="sparkles-outline" size={22} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.subscriptionTitle}>Subscription</Text>
                <Text style={styles.subscriptionSub}>Manage your plan</Text>
              </View>
              <Feather name="chevron-right" size={18} color="rgba(255,255,255,0.75)" />
            </LinearGradient>
          </Pressable>

          {/* Account */}
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <View style={styles.listCard}>
            {ACCOUNT_ITEMS.map((item, i) => renderItem(item, i, ACCOUNT_ITEMS.length))}
          </View>

          {/* Preferences */}
          <Text style={styles.sectionLabel}>PREFERENCES</Text>
          <View style={styles.listCard}>
            {PREFERENCE_ITEMS.map((item, i) =>
              renderItem(item, i, PREFERENCE_ITEMS.length),
            )}
          </View>

          {/* Log out */}
          <Pressable
            style={({ pressed }) => [styles.logoutButton, pressed && { opacity: 0.85 }]}
            onPress={handleLogout}
          >
            <Feather name="log-out" size={18} color={t.red} />
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>

      {dialog}
    </View>
  );
};

export default LandlordProfile;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },

  header: { marginBottom: 20 },
  title: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 28,
    color: t.text,
  },
  subtitle: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    color: t.muted,
  },

  profileCard: {
    padding: 18,
    borderRadius: 24,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    marginBottom: 14,
  },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarWrapper: { width: 80, height: 80 },
  avatar: { width: 80, height: 80, borderRadius: 40 },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,133,0,0.4)",
  },
  avatarText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 26,
    color: t.accentText,
  },
  editAvatarButton: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
    borderWidth: 2,
    borderColor: t.bg,
  },
  profileInfo: { flex: 1 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: {
    flexShrink: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 19,
    color: t.text,
  },
  contactText: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  rolePill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  rolePillText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    color: t.accentText,
  },

  verifyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    marginBottom: 14,
  },
  verifyIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  verifyTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 14,
    color: t.text,
  },
  verifyText: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: t.muted,
  },
  verifyButton: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: ORANGE,
  },
  verifyButtonText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    color: "#FFFFFF",
  },

  subscriptionBanner: { borderRadius: 20, overflow: "hidden", marginBottom: 26 },
  subscriptionGradient: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 20,
  },
  subscriptionIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  subscriptionTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  subscriptionSub: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
  },

  sectionLabel: {
    marginBottom: 10,
    marginLeft: 4,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    letterSpacing: 1.5,
    color: t.w(0.5),
  },
  listCard: {
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    overflow: "hidden",
    marginBottom: 26,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  listRowLast: { borderBottomWidth: 0 },
  listIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.14)",
  },
  listLabel: {
    flex: 1,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 15,
    color: t.text,
  },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  pillGreen: { backgroundColor: t.greenSoft },
  pillOrange: { backgroundColor: "rgba(255,133,0,0.18)" },
  statusPillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },

  logoutButton: {
    height: 54,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: t.redSoft,
    borderWidth: 1,
    borderColor: "rgba(248,113,113,0.28)",
  },
  logoutText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.red,
  },
});