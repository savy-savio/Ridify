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

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

interface ListItem {
  id: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  route: string;
  rightElement?: "chevron" | "verified";
}

const ACCOUNT_ITEMS: ListItem[] = [
  {
    id: "personal",
    label: "Personal information",
    icon: "user",
    route: "/profile/personal-information",
    rightElement: "chevron",
  },
  {
    id: "inspections",
    label: "My inspections",
    icon: "calendar",
    route: "/inspections",
    rightElement: "chevron",
  },
  {
    id: "service-requests",
    label: "My service requests",
    icon: "tool",
    route: "/service-requests",
    rightElement: "chevron",
  },
  {
    id: "verification",
    label: "Verification",
    icon: "shield",
    route: "/profile/verification",
    rightElement: "verified",
  },
  {
    id: "saved",
    label: "Saved items",
    icon: "heart",
    route: "/jobseekerdashboard/saved",
    rightElement: "chevron",
  },
  {
    id: "applications",
    label: "My applications",
    icon: "file-text",
    route: "/jobs/applications",
    rightElement: "chevron",
  },
];

const PREFERENCE_ITEMS: ListItem[] = [
  {
    id: "notifications",
    label: "Notifications",
    icon: "bell",
    route: "/profile/notifications",
    rightElement: "chevron",
  },
  {
    id: "settings",
    label: "App settings",
    icon: "settings",
    route: "/profile/app-settings",
    rightElement: "chevron",
  },
  {
    id: "security",
    label: "Security & privacy",
    icon: "lock",
    route: "/profile/security",
    rightElement: "chevron",
  },
];

/* ------------------------------- Screen ------------------------------- */
const Profile = () => {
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

  // refresh from the server every time this tab opens
  useFocusEffect(
    useCallback(() => {
      if (hasToken) fetchProfile().catch(() => {});
    }, [hasToken, fetchProfile]),
  );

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

  const renderItem = (item: ListItem, index: number, total: number) => (
    <Pressable
      key={item.id}
      style={({ pressed }) => [
        styles.listRow,
        index === total - 1 && styles.listRowLast,
        pressed && { opacity: 0.8 },
      ]}
      onPress={() => router.push(item.route as Href)}
    >
      <View style={styles.listIconCircle}>
        <Feather name={item.icon} size={17} color={ORANGE} />
      </View>
      <Text style={styles.listLabel}>{item.label}</Text>
      {item.rightElement === "verified" ? (
        <View style={styles.verifiedPill}>
          <Text style={styles.verifiedPillText}>Verified</Text>
        </View>
      ) : (
        <Feather name="chevron-right" size={18} color={t.w(0.45)} />
      )}
    </Pressable>
  );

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
            <Text style={styles.subtitle}>View and edit your personal profile</Text>
          </View>

          {/* Profile card */}
          <View style={styles.profileCard}>
            <View style={styles.profileRow}>
              <View style={styles.avatarWrapper}>
                {firstImage(profile?.image) ? (
                  <Image source={{ uri: firstImage(profile?.image) }} style={styles.avatar} />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      { alignItems: "center", justifyContent: "center", backgroundColor: t.w(0.1) },
                    ]}
                  >
                    <Text style={{ fontFamily: "PlusJakartaSans-Bold", fontSize: 24, color: t.text }}>
                      {initialsOf(profile?.fullName)}
                    </Text>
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
                    {profile?.fullName || "Your profile"}
                  </Text>
                  <Feather name="check-circle" size={15} color={t.blue} />
                </View>
                <Text style={styles.contactText} numberOfLines={2}>
                  {profile
                    ? `${profile.email} · ${formatPhoneDisplay(profile.phoneNumber)}`
                    : "Loading your details…"}
                </Text>
              </View>
            </View>

            {/* Subscription banner */}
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
                <View style={styles.subscriptionText}>
                  <Text style={styles.subscriptionTitle}>Subscription</Text>
                  <Text style={styles.subscriptionSub}>
                    View plans and manage your subscription
                  </Text>
                </View>
                <Feather
                  name="chevron-right"
                  size={18}
                  color="rgba(255,255,255,0.75)"
                />
              </LinearGradient>
            </Pressable>
          </View>

          {/* Account */}
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <View style={styles.listCard}>
            {ACCOUNT_ITEMS.map((item, i) =>
              renderItem(item, i, ACCOUNT_ITEMS.length),
            )}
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

export default Profile;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 40 },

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

  /* Profile card */
  profileCard: {
    padding: 14,
    borderRadius: 24,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    marginBottom: 28,
  },
  profileRow: { flexDirection: "row", gap: 14, marginBottom: 14 },
  avatarWrapper: { position: "relative" },
  avatar: {
    width: 62,
    height: 74,
    borderRadius: 18,
    backgroundColor: t.w(0.08),
  },
  editAvatarButton: {
    position: "absolute",
    bottom: -6,
    right: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: ORANGE,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: t.bg,
  },
  profileInfo: { flex: 1, justifyContent: "center", gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: {
    flexShrink: 1,
    fontSize: 18,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.text,
  },
  contactText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
  },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  ratingText: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: t.w(0.8),
  },

  /* Subscription banner */
  subscriptionBanner: { borderRadius: 36, overflow: "hidden" },
  subscriptionGradient: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 12,
    paddingRight: 18,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 36,
  },
  subscriptionIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(255,255,255,0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  subscriptionText: { flex: 1, gap: 2 },
  subscriptionTitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-Bold",
    color: "#FFFFFF",
  },
  subscriptionSub: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Regular",
    color: "rgba(255,255,255,0.75)",
  },

  /* Lists */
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
  verifiedPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: t.greenSoft,
  },
  verifiedPillText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    color: t.green,
  },

  /* Log out */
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