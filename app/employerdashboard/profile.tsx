import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useAgencyVerification } from "../../lib/api/queries/agency";
import { useEmployerVerification } from "../../lib/api/queries/employer";
import { useMyApplications, useMyJobs } from "../../lib/api/queries/job";
import { useSavedProperties } from "../../lib/api/queries/saved";
import { formatPhoneDisplay } from "../../lib/format";
import { firstImage } from "../../lib/image";
import { usePostJobGuard } from "../../lib/use-post-job-guard";
import { useAuthStore } from "../../store/auth-store";
import { useUserStore } from "../../store/user-store";
import { useChats } from "../context/chatcontext";
import { useListings } from "../context/listingscontext";
import { useProfile } from "../context/profilecontext";
import { useRole } from "../context/rolecontext";

const ORANGE = AUTH.orange;

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

type IconName = React.ComponentProps<typeof Feather>["name"];

interface Row {
  id: string;
  label: string;
  sub?: string;
  icon: IconName;
  route: string;
  badge?: "verified" | "pending" | "none";
}

/* ------------------------------- Screen ------------------------------- */
const Profile = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { show: showDialog, dialog } = useAppDialog();

  const profile = useUserStore((s) => s.profile);
  const fetchProfile = useUserStore((s) => s.fetchProfile);
  const hasToken = useAuthStore((s) => !!s.token);
  const logout = useAuthStore((s) => s.signOut);
  const { clearListings } = useListings();
  const { clearConversations } = useChats();
  const { resetProfile } = useProfile();
  const { setRole } = useRole();

  // numbers shown in the three small cards
  const savedQuery = useSavedProperties();
  const applicationsQuery = useMyApplications();
  const jobsQuery = useMyJobs();

  // An employer can be a company or a job agency: whichever one submitted KYC counts
  const employer = useEmployerVerification();
  const agency = useAgencyVerification();
  const { requireKyc } = usePostJobGuard(); // jobs can only be posted once verified
  const kyc: "verified" | "review" | "loading" | "none" =
    employer.status === "verified" || agency.status === "verified"
      ? "verified"
      : employer.status === "review" || agency.status === "review"
        ? "review"
        : employer.status === "loading" || agency.status === "loading"
          ? "loading"
          : "none";
  const verified = kyc === "verified";

  const savedCount = savedQuery.data?.length ?? 0;
  const applicationsCount = applicationsQuery.data?.data?.length ?? 0;
  const jobsCount = jobsQuery.data?.data?.length ?? 0;

  // refresh from the server every time this tab opens
  useFocusEffect(
    useCallback(() => {
      if (hasToken) fetchProfile().catch(() => {});
    }, [hasToken, fetchProfile]),
  );

  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const photo = firstImage(profile?.image);

  const handleLogout = () =>
    showDialog({
      variant: "warning",
      title: "Log out?",
      message: "You will need to sign in again to use Ridify.",
      primaryLabel: "Log out",
      primaryDestructive: true,
      secondaryLabel: "Cancel",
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
    });

  /* -------------------------------- lists -------------------------------- */
  const activityRows: Row[] = [
    {
      id: "jobs",
      label: "My job posts",
      sub: "Jobs you have listed",
      icon: "briefcase",
      route: "/jobs/mylistings",
    },
    {
      id: "post",
      label: "Post a new job",
      sub: "Find the right person to hire",
      icon: "plus-circle",
      route: "/jobs/post",
    },
    {
      id: "rental-requests",
      label: "My rental requests",
      sub: "Items you asked to rent",
      icon: "package",
      route: "/rentals/requests?as=renter",
    },
    {
      id: "artisan-requests",
      label: "My artisan requests",
      sub: "Jobs you asked artisans to do",
      icon: "tool",
      route: "/my-requests",
    },
    {
      id: "inspections",
      label: "My inspections",
      sub: "Viewings you have booked",
      icon: "calendar",
      route: "/inspections",
    },
    {
      id: "applications",
      label: "My applications",
      sub: "Jobs you applied for",
      icon: "file-text",
      route: "/jobs/applications",
    },
    {
      id: "saved",
      label: "Saved items",
      sub: `${savedCount} saved`,
      icon: "heart",
      route: "/employerdashboard/saved",
    },
  ];

  const accountRows: Row[] = [
    {
      id: "personal",
      label: "Personal information",
      icon: "user",
      route: "/profile/personal-information",
    },
    {
      id: "verification",
      label: "Verification",
      icon: "shield",
      route:
        kyc === "none" || kyc === "loading"
          ? "/employer/personal-information"
          : kyc === "review"
            ? "/employer/submitted"
            : "/profile/verification",
      badge:
        kyc === "verified" ? "verified" : kyc === "review" ? "pending" : "none",
    },
    {
      id: "security",
      label: "Security & privacy",
      icon: "lock",
      route: "/profile/security",
    },
    {
      id: "settings",
      label: "App settings",
      icon: "settings",
      route: "/profile/app-settings",
    },
  ];

  const renderRows = (rows: Row[]) => (
    <View style={styles.listCard}>
      {rows.map((r, i) => (
        <Pressable
          key={r.id}
          onPress={() =>
            r.id === "post"
              ? requireKyc(() => router.push(r.route as Href))
              : router.push(r.route as Href)
          }
          style={({ pressed }) => [
            styles.row,
            i === rows.length - 1 && styles.rowLast,
            pressed && { opacity: 0.8 },
          ]}
        >
          <View style={styles.rowIcon}>
            <Feather name={r.icon} size={17} color={ORANGE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>{r.label}</Text>
            {!!r.sub && <Text style={styles.rowSub}>{r.sub}</Text>}
          </View>
          {r.badge === "verified" ? (
            <View style={styles.verifiedPill}>
              <Text style={styles.verifiedPillText}>Verified</Text>
            </View>
          ) : r.badge === "pending" ? (
            <View
              style={[styles.verifiedPill, { backgroundColor: t.amberSoft }]}
            >
              <Text style={[styles.verifiedPillText, { color: t.amber }]}>
                Pending
              </Text>
            </View>
          ) : r.badge === "none" ? (
            <View style={[styles.verifiedPill, { backgroundColor: t.w(0.08) }]}>
              <Text style={[styles.verifiedPillText, { color: t.muted }]}>
                Not verified
              </Text>
            </View>
          ) : (
            <Feather name="chevron-right" size={18} color={t.w(0.4)} />
          )}
        </Pressable>
      ))}
    </View>
  );

  const stats: { id: string; value: number; label: string; icon: IconName }[] =
    [
      { id: "j", value: jobsCount, label: "Job posts", icon: "briefcase" },
      {
        id: "a",
        value: applicationsCount,
        label: "Applications",
        icon: "file-text",
      },
      { id: "s", value: savedCount, label: "Saved", icon: "heart" },
    ];

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.isDark ? "light" : "dark"}
        backgroundColor={t.isDark ? "#001D40" : "#FFFFFF"}
        translucent={false}
      />

      <SafeAreaView style={{ flex: 1 }} edges={["left", "right"]}>
        {/* ------------------------------ Hero ------------------------------ */}
        <LinearGradient
          colors={t.isDark ? ["#001D40", "#1C2435"] : ["#FFFFFF", "#FFF1E0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.heroBlobA} />
          <View style={styles.heroBlobB} />

          <View style={styles.heroTop}>
            <Text style={[styles.heroTitle, { color: ink }]}>My profile</Text>
            <Pressable
              onPress={() =>
                router.push("/profile/personal-information" as Href)
              }
              style={styles.roundBtn}
              accessibilityLabel="Edit profile"
            >
              <Feather name="edit-2" size={16} color={ink} />
            </Pressable>
          </View>

          <View style={styles.identity}>
            <View style={styles.avatarRing}>
              {photo ? (
                <Image
                  source={{ uri: photo }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarImg, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>
                    {initialsOf(profile?.fullName)}
                  </Text>
                </View>
              )}
              <Pressable
                onPress={() =>
                  router.push("/profile/personal-information" as Href)
                }
                style={styles.camera}
                accessibilityLabel="Change photo"
              >
                <Feather name="camera" size={12} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={[styles.name, { color: ink }]} numberOfLines={1}>
                  {profile?.fullName || "Your profile"}
                </Text>
                {verified && (
                  <MaterialCommunityIcons
                    name="check-decagram"
                    size={18}
                    color="#3B82F6"
                  />
                )}
              </View>
              <Text style={styles.contact} numberOfLines={1}>
                {profile?.email || "Loading your details…"}
              </Text>
              {!!profile?.phoneNumber && (
                <Text style={styles.contact} numberOfLines={1}>
                  {formatPhoneDisplay(profile.phoneNumber)}
                </Text>
              )}
            </View>
          </View>
        </LinearGradient>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* ------------------------------ Stats ------------------------------ */}
          <View style={styles.statsRow}>
            {stats.map((s) => (
              <View key={s.id} style={styles.statCard}>
                <View style={styles.statIcon}>
                  <Feather name={s.icon} size={15} color={ORANGE} />
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel} numberOfLines={1}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.body}>
            {/* Subscription banner */}
            {/* <Pressable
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
            </Pressable> */}

            <Text style={styles.sectionLabel}>MY ACTIVITY</Text>
            {renderRows(activityRows)}

            <Text style={styles.sectionLabel}>ACCOUNT</Text>
            {renderRows(accountRows)}

            <Pressable
              style={({ pressed }) => [
                styles.logout,
                pressed && { opacity: 0.85 },
              ]}
              onPress={handleLogout}
            >
              <Feather name="log-out" size={18} color={t.red} />
              <Text style={styles.logoutText}>Log out</Text>
            </Pressable>
          </View>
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

    /* hero */
    hero: {
      width: "100%",
      paddingHorizontal: 20,
      paddingBottom: 22,
      zIndex: 2,
      borderBottomLeftRadius: 30,
      borderBottomRightRadius: 30,
      overflow: "hidden",
      borderBottomWidth: t.isDark ? 0 : 1,
      borderBottomColor: t.cardBorder,
    },
    heroBlobA: {
      position: "absolute",
      top: -70,
      right: -60,
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: t.isDark
        ? "rgba(255,133,0,0.16)"
        : "rgba(255,133,0,0.12)",
    },
    heroBlobB: {
      position: "absolute",
      bottom: -60,
      left: -40,
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: t.isDark
        ? "rgba(255,255,255,0.05)"
        : "rgba(0,29,64,0.04)",
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    heroTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 20,
      letterSpacing: -0.3,
    },
    roundBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.12)" : "#FFFFFF",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.16)" : "#E5E7EB",
    },
    identity: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginTop: 22,
    },
    avatarRing: {
      width: 86,
      height: 86,
      borderRadius: 43,
      padding: 3,
      borderWidth: 2.5,
      borderColor: ORANGE,
    },
    avatarImg: { width: "100%", height: "100%", borderRadius: 40 },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,133,0,0.22)" : "#FFF1E0",
    },
    avatarText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 28,
      color: t.isDark ? "#FFB866" : "#E36F00",
    },
    camera: {
      position: "absolute",
      right: -4,
      bottom: -4,
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
      borderWidth: 2,
      borderColor: t.isDark ? "#1C2435" : "#FFFFFF",
    },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    name: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 21,
      letterSpacing: -0.3,
    },
    contact: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.isDark ? "rgba(255,255,255,0.72)" : "#5D6577",
    },

    /* stats */
    statsRow: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 20,
      marginTop: 20,
    },
    statCard: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      paddingHorizontal: 6,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    statIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    statValue: {
      marginTop: 8,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 20,
      color: t.text,
    },
    statLabel: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.muted,
    },

    /* body */
    body: { paddingHorizontal: 20, paddingTop: 22 },
    sectionLabel: {
      marginTop: 18,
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
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.07),
    },
    rowLast: { borderBottomWidth: 0 },
    rowIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    rowLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 15,
      color: t.text,
    },
    rowSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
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

    /* subscription banner */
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

    logout: {
      marginTop: 26,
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
