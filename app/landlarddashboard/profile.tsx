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
import { useLandlordInspections } from "../../lib/api/queries/inspection";
import { useMyApplications } from "../../lib/api/queries/job";
import { useLandlordVerification } from "../../lib/api/queries/landlord";
import { useMyProperties } from "../../lib/api/queries/property";
import { formatPhoneDisplay } from "../../lib/format";
import { firstImage } from "../../lib/image";
import { guardUpload } from "../../lib/upload-gate";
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
    .join("") || "L";

type IconName = React.ComponentProps<typeof Feather>["name"];

interface Row {
  id: string;
  label: string;
  sub?: string;
  icon: IconName;
  route?: string;
  /** use this instead of `route` when the row needs custom logic */
  onPress?: () => void;
  badge?: number;
}

/* ------------------------------- Screen ------------------------------- */
export default function LandlordProfile() {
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

  // verification (KYC) status of this landlord
  const { status: kycStatus, refetch: refetchKyc } = useLandlordVerification();
  const kycVerified = kycStatus === "verified";
  const kycLoading = kycStatus === "loading";

  // numbers shown in the three small cards
  const properties = useMyProperties();
  const inspections = useLandlordInspections();
  const applications = useMyApplications(); // jobs I applied for
  const applicationsCount =
    applications.data?.count ?? applications.data?.data?.length ?? 0;
  const listingsCount = properties.data?.length ?? 0;
  const requestsCount = inspections.data?.length ?? 0;
  const pendingCount =
    inspections.data?.filter((r) => r.status === "pending").length ?? 0;

  // refresh the profile and the verification every time this tab opens
  useFocusEffect(
    useCallback(() => {
      if (hasToken) {
        fetchProfile().catch(() => {});
        refetchKyc();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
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

  /* ----------------------------- verification ----------------------------- */
  const verification = (() => {
    if (kycLoading)
      return {
        tone: "muted" as const,
        title: "Checking verification…",
        sub: "",
        cta: "",
        onPress: undefined as undefined | (() => void),
      };
    if (kycStatus === "error")
      return {
        tone: "amber" as const,
        title: "Could not check verification",
        sub: "Check your connection and try again.",
        cta: "Try again",
        onPress: () => {
          refetchKyc();
        },
      };
    if (kycStatus === "none")
      return {
        tone: "amber" as const,
        title: "Get verified",
        sub: "Verify your identity to earn a trusted badge and win tenants’ trust.",
        cta: "Start verification",
        onPress: () => router.push("/landlord/personalinformation" as Href),
      };
    if (!kycVerified)
      return {
        tone: "amber" as const,
        title: "Verification in review",
        sub: "We’re checking your documents. This usually takes 24–48 hours.",
        cta: "View status",
        onPress: () => router.push("/landlord/submitted" as Href),
      };
    return {
      tone: "green" as const,
      title: "Verified landlord",
      sub: "Tenants see your trusted badge on every listing.",
      cta: "",
      onPress: undefined as undefined | (() => void),
    };
  })();

  const toneColor =
    verification.tone === "green"
      ? t.green
      : verification.tone === "amber"
        ? t.amber
        : t.muted;
  const toneSoft =
    verification.tone === "green"
      ? t.greenSoft
      : verification.tone === "amber"
        ? t.amberSoft
        : t.w(0.08);

  /* -------------------------------- lists -------------------------------- */
  const businessRows: Row[] = [
    {
      id: "listings",
      label: "My listings",
      sub: `${listingsCount} ${listingsCount === 1 ? "property" : "properties"}`,
      icon: "home",
      route: "/landlarddashboard/listings",
    },
    {
      id: "inspections",
      label: "Inspection requests",
      sub: "Tenants who want to visit your homes",
      icon: "calendar",
      route: "/inspection-requests",
      badge: pendingCount,
    },
    {
      id: "upload",
      label: "Upload a property",
      sub: "Add a new home to rent out",
      icon: "plus-circle",
      onPress: () =>
        guardUpload(kycStatus, () =>
          router.push("/landlarddashboard/upload" as Href),
        ),
    },
  ];

  const activityRows: Row[] = [
    {
      id: "applications",
      label: "My applications",
      sub: `${applicationsCount} sent`,
      icon: "file-text",
      route: "/jobs/applications",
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
      sub: "Home visits you booked",
      icon: "calendar",
      route: "/inspections",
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
      id: "notifications",
      label: "Notifications",
      icon: "bell",
      route: "/notifications",
    },
    // {
    //   id: "subscription",
    //   label: "Subscription",
    //   sub: "Manage your plan",
    //   icon: "star",
    //   route: "/data/subscription",
    // },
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
            r.onPress ? r.onPress() : router.push(r.route as Href)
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
          {!!r.badge && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {r.badge > 99 ? "99+" : r.badge}
              </Text>
            </View>
          )}
          <Feather name="chevron-right" size={18} color={t.w(0.4)} />
        </Pressable>
      ))}
    </View>
  );

  const stats: { id: string; value: number; label: string; icon: IconName }[] =
    [
      { id: "l", value: listingsCount, label: "Listings", icon: "home" },
      { id: "r", value: requestsCount, label: "Requests", icon: "calendar" },
      { id: "p", value: pendingCount, label: "Pending", icon: "clock" },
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
                {kycVerified && (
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

          <View style={styles.pillRow}>
            <View style={styles.rolePill}>
              <Feather name="home" size={12} color={t.accentText} />
              <Text style={styles.rolePillText}>Landlord</Text>
            </View>
            {!kycLoading && kycStatus !== "error" && (
              <View style={[styles.rolePill, { backgroundColor: toneSoft }]}>
                <View style={[styles.dot, { backgroundColor: toneColor }]} />
                <Text style={[styles.rolePillText, { color: toneColor }]}>
                  {kycVerified
                    ? "Verified"
                    : kycStatus === "review"
                      ? "Pending review"
                      : "Not verified"}
                </Text>
              </View>
            )}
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
            {/* --------------------------- Verification --------------------------- */}
            <View style={[styles.verifyCard, { borderColor: toneColor }]}>
              <View style={[styles.verifyIcon, { backgroundColor: toneSoft }]}>
                <MaterialCommunityIcons
                  name={kycVerified ? "shield-check" : "shield-alert-outline"}
                  size={24}
                  color={toneColor}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.verifyTitle}>{verification.title}</Text>
                {!!verification.sub && (
                  <Text style={styles.verifySub}>{verification.sub}</Text>
                )}
                {!!verification.cta && (
                  <Pressable
                    onPress={verification.onPress}
                    style={styles.verifyBtn}
                  >
                    <Text style={styles.verifyBtnText}>{verification.cta}</Text>
                    <Feather name="arrow-right" size={14} color="#FFFFFF" />
                  </Pressable>
                )}
              </View>
            </View>

            <Text style={styles.sectionLabel}>MY PROPERTIES</Text>
            {renderRows(businessRows)}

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
}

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
    pillRow: { flexDirection: "row", gap: 8, marginTop: 18, flexWrap: "wrap" },
    rolePill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: t.orangeSoft,
    },
    rolePillText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    dot: { width: 7, height: 7, borderRadius: 4 },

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
    verifyCard: {
      flexDirection: "row",
      gap: 14,
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      backgroundColor: t.card,
      marginBottom: 8,
    },
    verifyIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
    },
    verifyTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    verifySub: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12.5,
      lineHeight: 18,
      color: t.muted,
    },
    verifyBtn: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 12,
      height: 38,
      paddingHorizontal: 16,
      borderRadius: 19,
      backgroundColor: ORANGE,
    },
    verifyBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12.5,
      color: "#FFFFFF",
    },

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
    badge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    badgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: "#FFFFFF",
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
