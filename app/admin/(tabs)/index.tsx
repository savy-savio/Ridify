import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  Avatar,
  Confirm,
  Pill,
  agoOf,
  whenOf,
} from "../../../components/admin/ui";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import {
  AdBanner,
  type BannerAction,
} from "../../../components/rental/ad-banner";
import { useAdminAllKyc } from "../../../lib/api/queries/adminRental";
import { useUnreadNotificationCount } from "../../../lib/api/queries/notification";
import { useActivity, useAdmin } from "../../../store/admin-store";
import { useUserStore } from "../../../store/user-store";

const ORANGE = AUTH.orange;
const SIDE = 20;
const WEEK = 7 * 24 * 60 * 60 * 1000;

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "A";

const ACTIVITY_ICON = {
  kyc: "shield",
  property: "home",
  occupied: "home",
  user: "users",
  verified: "check-circle",
} as const;

/** Where each advert slide goes for an admin */
const BANNER_ROUTES: Record<string, string> = {
  homes: "/admin/properties",
  rentals: "/admin/rentals",
  artisans: "/admin/users",
  jobs: "/admin/jobs",
};

type FeatherName = keyof typeof Feather.glyphMap;

/* ------------------------------- Screen ------------------------------- */
export default function Overview() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const { width } = useWindowDimensions();
  const bannerWidth = width - SIDE * 2;

  const users = useAdmin((s) => s.users) ?? [];
  const properties = useAdmin((s) => s.properties) ?? [];
  const inspections = useAdmin((s) => s.inspections) ?? [];
  const verified = useAdmin((s) => s.verified) ?? [];
  const allKyc = useAdmin((s) => s.kyc) ?? [];
  const pendingAll = useAdmin((s) => s.pending) ?? [];
  const loading = useAdmin((s) => s.loading);
  const load = useAdmin((s) => s.load);
  const logout = useAdmin((s) => s.logout);
  const activity = useActivity();
  const profile = useUserStore((s) => s.profile);

  const [signOut, setSignOut] = useState(false);

  const pending = pendingAll.filter(Boolean);
  const n = pending.length;
  const unreadQuery = useUnreadNotificationCount();
  const unread = unreadQuery.data ?? 0;
  // rental-owner KYC (GET /api/v1/admin/allRentalKyc)
  const rentalKyc = useAdminAllKyc();
  const rentalKycWaiting = (rentalKyc.data ?? []).filter(
    (k) => !k.kycVerified,
  ).length;
  const rentalKycTotal = rentalKyc.data?.length ?? 0;
  const verifiedTotal = verified.length + rentalKycTotal - rentalKycWaiting;
  const kycTotal = allKyc.length + rentalKycTotal;

  const today = new Date()
    .toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
    })
    .toUpperCase();

  const onBannerAction = (_a: BannerAction, slideId: string) => {
    const href = BANNER_ROUTES[slideId];
    if (href) router.push(href as any);
    // "all-in-one" is only a welcome advert: it has nowhere to go
  };

  /* ------------------------------ the numbers ------------------------------ */
  const metrics = useMemo(() => {
    const since = Date.now() - WEEK;
    const newUsers = users.filter((u) => {
      const at = Date.parse(u.joinedAt);
      return Number.isFinite(at) && at >= since;
    }).length;
    const available = properties.filter((p) => p.available).length;
    const verifiedShare = kycTotal
      ? Math.round((verifiedTotal / kycTotal) * 100)
      : 0;
    return {
      newUsers,
      available,
      occupied: properties.length - available,
      verifiedShare,
    };
  }, [users, properties, verifiedTotal, kycTotal]);

  // things an admin has to act on, biggest first
  const attention = [
    {
      id: "kyc",
      icon: "shield" as FeatherName,
      title: "KYC reviews",
      sub: "Landlords, employers and agencies",
      count: n,
      to: "/admin/kyc",
    },
    {
      id: "rental-kyc",
      icon: "package" as FeatherName,
      title: "Rental owner verifications",
      sub: "Identity checks waiting",
      count: rentalKycWaiting,
      to: "/admin/rental-kyc",
    },
    {
      id: "inspections",
      icon: "calendar" as FeatherName,
      title: "Inspection requests",
      sub: "Requests from inspectors",
      count: inspections.length,
      to: "/admin/inspections",
    },
  ].filter((a) => a.count > 0);
  const attentionTotal = attention.reduce((sum, a) => sum + a.count, 0);
  const reviewTotal = n + rentalKycWaiting;

  const kpis: {
    id: string;
    icon: FeatherName;
    label: string;
    value: number;
    sub: string;
    to: string;
    tone: "orange" | "blue" | "green" | "amber";
    trend?: string;
  }[] = [
    {
      id: "users",
      icon: "users",
      label: "Total users",
      value: users.length,
      sub: `${users.filter((u) => u.verified).length} verified accounts`,
      to: "/admin/users",
      tone: "blue",
      trend:
        metrics.newUsers > 0 ? `+${metrics.newUsers} this week` : undefined,
    },
    {
      id: "properties",
      icon: "home",
      label: "Properties",
      value: properties.length,
      sub: `${metrics.available} available · ${metrics.occupied} occupied`,
      to: "/admin/properties",
      tone: "orange",
    },
    {
      id: "verified",
      icon: "check-circle",
      label: "Verified KYC",
      value: verifiedTotal,
      sub: kycTotal
        ? `${metrics.verifiedShare}% of ${kycTotal} submissions`
        : "No submissions yet",
      to: "/admin/kyc",
      tone: "green",
    },
    {
      id: "pending",
      icon: "clock",
      label: "Pending KYC",
      value: reviewTotal,
      sub: reviewTotal > 0 ? "Awaiting your review" : "Nothing waiting",
      to: "/admin/kyc",
      tone: reviewTotal > 0 ? "amber" : "green",
    },
  ];

  const toneOf = (tone: "orange" | "blue" | "green" | "amber") =>
    tone === "blue"
      ? { fg: t.blue, bg: t.blueSoft }
      : tone === "green"
        ? { fg: t.green, bg: t.greenSoft }
        : tone === "amber"
          ? { fg: t.amber, bg: t.amberSoft }
          : { fg: ORANGE, bg: t.orangeSoft };

  const manage: {
    id: string;
    icon: FeatherName;
    title: string;
    sub: string;
    to: string;
    badge?: number;
  }[] = [
    {
      id: "inspections",
      icon: "calendar",
      title: "Inspection requests",
      sub: `${inspections.length} ${inspections.length === 1 ? "request" : "requests"} from inspectors`,
      to: "/admin/inspections",
    },
    {
      id: "jobs",
      icon: "briefcase",
      title: "Jobs",
      sub: "Every job posted on the platform",
      to: "/admin/jobs",
    },
    {
      id: "rental-kyc",
      icon: "shield",
      title: "Rental owner KYC",
      sub:
        rentalKycWaiting > 0
          ? `${rentalKycWaiting} waiting for review`
          : "Review rental owner verifications",
      to: "/admin/rental-kyc",
      badge: rentalKycWaiting,
    },
    {
      id: "rentals",
      icon: "package",
      title: "Rentals",
      sub: "Every rental listed on the platform",
      to: "/admin/rentals",
    },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.isDark ? "light" : "dark"}
        backgroundColor={t.isDark ? "#001D40" : "#FFFFFF"}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["left", "right"]}>
        {/* Header */}
        <LinearGradient
          colors={t.isDark ? ["#001D40", "#1C2435"] : ["#FFFFFF", "#FFF1E0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.heroBlobA} />
          <View style={styles.heroBlobB} />

          {/* profile + role */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() => router.navigate("/admin/profile" as any)}
              style={styles.avatarRing}
              accessibilityLabel="Open profile"
            >
              <Avatar
                key={profile?.image ?? "none"}
                name={profile?.fullName || "Admin"}
                size={45}
                image={profile?.image ?? undefined}
              />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.welcomeSmall}>Administrator</Text>
              <View style={styles.nameRow}>
                <Text style={styles.welcomeName} numberOfLines={1}>
                  {profile?.fullName || "Admin"}
                </Text>
                <Feather name="check-circle" size={14} color={t.blue} />
              </View>
            </View>
            <Pressable
              onPress={() => router.push("/admin/notifications" as any)}
              style={styles.roundBtn}
              accessibilityLabel="Notifications"
            >
              <Feather name="bell" size={18} color={ink} />
              {unread > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unread > 9 ? "9+" : unread}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            {today}
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Platform <Text style={{ color: ORANGE }}>Overview</Text>
          </Text>

          {/* review KYC + sign out */}
          <View style={styles.locRow}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => router.push("/admin/kyc" as any)}
            >
              <Feather name="shield" size={18} color="#FFFFFF" />
              <Text style={styles.primaryBtnText}>
                {reviewTotal > 0
                  ? `Review KYC requests · ${reviewTotal}`
                  : "Review KYC requests"}
              </Text>
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => setSignOut(true)}
              accessibilityLabel="Sign out"
            >
              <Feather name="log-out" size={18} color={ink} />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => {
                load();
                rentalKyc.refetch();
                unreadQuery.refetch();
              }}
              tintColor={ORANGE}
            />
          }
        >
          {/* Sliding advert banner */}
          <View style={styles.bannerWrap}>
            <AdBanner width={bannerWidth} onAction={onBannerAction} />
          </View>

          {/* Needs attention */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Needs attention</Text>
          </View>
          <View style={styles.panel}>
            <View style={styles.panelHead}>
              <View
                style={[
                  styles.panelDot,
                  { backgroundColor: attentionTotal > 0 ? ORANGE : t.green },
                ]}
              />
              <Text style={styles.panelTitle}>
                {attentionTotal > 0 ? "Action required" : "All caught up"}
              </Text>
              {attentionTotal > 0 && (
                <Text style={styles.panelTotal}>
                  {attentionTotal} open{" "}
                  {attentionTotal === 1 ? "item" : "items"}
                </Text>
              )}
            </View>
            {attention.length === 0 ? (
              <View style={styles.clear}>
                <Feather name="check-circle" size={18} color={t.green} />
                <Text style={styles.clearText}>
                  No reviews or requests are waiting.
                </Text>
              </View>
            ) : (
              attention.map((a, i) => (
                <Pressable
                  key={a.id}
                  onPress={() => router.push(a.to as any)}
                  style={({ pressed }) => [
                    styles.groupRow,
                    i < attention.length - 1 && styles.groupRowDivider,
                    pressed && { opacity: 0.9 },
                  ]}
                >
                  <View style={styles.groupIcon}>
                    <Feather name={a.icon} size={17} color={ORANGE} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.groupTitle}>{a.title}</Text>
                    <Text style={styles.groupSub}>{a.sub}</Text>
                  </View>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {a.count > 99 ? "99+" : a.count}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={t.w(0.4)} />
                </Pressable>
              ))
            )}
          </View>

          {/* Key metrics */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Key metrics</Text>
          </View>
          <View style={styles.kpiGrid}>
            {kpis.map((k) => {
              const c = toneOf(k.tone);
              return (
                <Pressable
                  key={k.id}
                  onPress={() => router.push(k.to as any)}
                  style={({ pressed }) => [
                    styles.kpiCard,
                    pressed && { opacity: 0.92 },
                  ]}
                >
                  <View style={[styles.kpiAccent, { backgroundColor: c.fg }]} />
                  <View style={styles.kpiTop}>
                    <View style={[styles.kpiIcon, { backgroundColor: c.bg }]}>
                      <Feather name={k.icon} size={17} color={c.fg} />
                    </View>
                    {k.trend ? (
                      <View
                        style={[styles.trend, { backgroundColor: t.greenSoft }]}
                      >
                        <Feather name="trending-up" size={11} color={t.green} />
                        <Text style={[styles.trendText, { color: t.green }]}>
                          {k.trend}
                        </Text>
                      </View>
                    ) : (
                      <Feather
                        name="arrow-up-right"
                        size={15}
                        color={t.w(0.4)}
                      />
                    )}
                  </View>
                  <Text style={styles.kpiLabel}>{k.label}</Text>
                  <Text style={styles.kpiValue}>{k.value}</Text>
                  <Text style={styles.kpiSub} numberOfLines={1}>
                    {k.sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Manage */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Manage</Text>
          </View>
          <View style={styles.panel}>
            {manage.map((m, i) => (
              <Pressable
                key={m.id}
                onPress={() => router.push(m.to as any)}
                style={({ pressed }) => [
                  styles.groupRow,
                  i < manage.length - 1 && styles.groupRowDivider,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <View style={styles.groupIcon}>
                  <Feather name={m.icon} size={17} color={ORANGE} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle}>{m.title}</Text>
                  <Text style={styles.groupSub}>{m.sub}</Text>
                </View>
                {!!m.badge && (
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>
                      {m.badge > 99 ? "99+" : m.badge}
                    </Text>
                  </View>
                )}
                <Feather name="chevron-right" size={18} color={t.w(0.4)} />
              </Pressable>
            ))}
          </View>

          {/* Recent requests */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent requests</Text>
            <Pressable
              hitSlop={10}
              onPress={() => router.push("/admin/kyc" as any)}
            >
              <Text style={styles.sectionLink}>View all</Text>
            </Pressable>
          </View>
          <View style={styles.panel}>
            {pending.length === 0 && (
              <View style={styles.clear}>
                <Feather name="inbox" size={18} color={t.muted} />
                <Text style={styles.clearText}>No pending KYC requests.</Text>
              </View>
            )}
            {pending.slice(0, 3).map((k, i, list) => (
              <Pressable
                key={k.id}
                style={({ pressed }) => [
                  styles.groupRow,
                  i < list.length - 1 && styles.groupRowDivider,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => router.push("/admin/kyc" as any)}
              >
                <View style={styles.rowAvatar}>
                  <Text style={styles.rowAvatarText}>
                    {initialsOf(k.name ?? "")}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle} numberOfLines={1}>
                    {k.name || "Unnamed"}
                  </Text>
                  <Text style={styles.groupSub}>{whenOf(k.submittedAt)}</Text>
                </View>
                <Pill tone="pending" />
                <Feather name="chevron-right" size={18} color={t.w(0.4)} />
              </Pressable>
            ))}
          </View>

          {/* Recent activity */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable
              hitSlop={10}
              onPress={() => router.push("/admin/notifications" as any)}
            >
              <Text style={styles.sectionLink}>See all</Text>
            </Pressable>
          </View>
          <View style={styles.panel}>
            {activity.length === 0 && (
              <View style={styles.clear}>
                <Feather name="activity" size={18} color={t.muted} />
                <Text style={styles.clearText}>Nothing has happened yet.</Text>
              </View>
            )}
            {activity.slice(0, 4).map((a, i, list) => (
              <Pressable
                key={a.id}
                style={({ pressed }) => [
                  styles.groupRow,
                  i < list.length - 1 && styles.groupRowDivider,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => router.push(a.href as any)}
              >
                <View style={styles.groupIcon}>
                  <Feather
                    name={ACTIVITY_ICON[a.kind]}
                    size={17}
                    color={ORANGE}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupTitle} numberOfLines={1}>
                    {a.title}
                  </Text>
                  <Text style={styles.groupSub} numberOfLines={1}>
                    {a.body}
                  </Text>
                </View>
                <Text style={styles.ago}>{agoOf(a.at)}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>

      <Confirm
        visible={signOut}
        title="Sign out?"
        body="You will need to sign in again to manage Ridify."
        action="Sign out"
        onCancel={() => setSignOut(false)}
        onConfirm={async () => logout()}
      />
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: SIDE, paddingTop: 22, paddingBottom: 32 },

    hero: {
      width: "100%",
      borderBottomLeftRadius: 30,
      borderBottomRightRadius: 30,
      paddingHorizontal: SIDE,
      paddingBottom: 20,
      overflow: "hidden",
      zIndex: 2,
      borderBottomWidth: t.isDark ? 0 : 1,
      borderBottomColor: t.cardBorder,
      shadowColor: "#001D40",
      shadowOpacity: t.isDark ? 0.12 : 0.04,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: t.isDark ? 2 : 1,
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
    welcomeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    avatarRing: {
      width: 54,
      height: 54,
      borderRadius: 27,
      padding: 2.5,
      borderWidth: 2,
      borderColor: ORANGE,
      alignItems: "center",
      justifyContent: "center",
    },
    welcomeSmall: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12.5,
      color: t.isDark ? "rgba(255,255,255,0.72)" : "#5D6577",
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 1,
    },
    welcomeName: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 19,
      letterSpacing: -0.3,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },
    roundBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.12)" : "#FFFFFF",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.16)" : "#E5E7EB",
    },
    bellBadge: {
      position: "absolute",
      top: -3,
      right: -3,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
      borderWidth: 1.5,
      borderColor: t.isDark ? "#001D40" : "#FFFFFF",
    },
    bellBadgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 9,
      color: "#FFFFFF",
    },

    eyebrow: {
      marginTop: 22,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 10.5,
      letterSpacing: 0.6,
      color: t.isDark ? "#FFA033" : "#E36F00",
    },
    heading: {
      marginTop: 6,
      marginBottom: 16,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 27,
      lineHeight: 34,
      letterSpacing: -0.6,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },

    locRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    primaryBtn: {
      flex: 1,
      height: 52,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: ORANGE,
    },
    primaryBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: "#FFFFFF",
    },
    heartBtn: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },

    bannerWrap: { marginTop: 0 },
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      marginTop: 18,
      borderRadius: 18,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    bannerIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },
    bannerDim: { fontFamily: "PlusJakartaSans-Regular", color: t.muted },

    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 26,
      marginBottom: 14,
    },
    sectionTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 19,
      color: t.text,
    },
    sectionLink: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.accentText,
    },

    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 12,
    },
    statCard: {
      width: "48.5%",
      padding: 16,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
    },
    statTopRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    statIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.16)",
    },
    statValue: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 26,
      color: t.text,
    },
    statLabel: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },

    list: { gap: 12 },
    rowCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
    },
    rowAvatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.2)",
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.4)",
    },
    rowAvatarText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.accentText,
    },
    rowTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    rowSub: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    activityIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.16)",
    },
    countBadge: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    countBadgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: "#FFFFFF",
    },
    ago: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.4),
    },
    emptyCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 18,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    emptyText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 13,
      color: t.muted,
    },

    /* ---- professional cards ---- */
    // "Needs attention" panel
    panel: {
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      overflow: "hidden",
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: t.isDark ? 0 : 2,
    },
    panelHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.divider,
    },
    panelDot: { width: 8, height: 8, borderRadius: 4 },
    panelTitle: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14.5,
      color: t.text,
    },
    panelTotal: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.muted,
    },
    groupRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    groupRowDivider: { borderBottomWidth: 1, borderBottomColor: t.divider },
    groupIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    groupTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    groupSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    clear: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    clearText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },
    // key metrics
    kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    kpiCard: {
      width: "48.2%",
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      padding: 16,
      overflow: "hidden",
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: t.isDark ? 0 : 2,
    },
    kpiAccent: { position: "absolute", left: 0, top: 0, bottom: 0, width: 3 },
    kpiTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    kpiIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    kpiLabel: {
      marginTop: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      letterSpacing: 0.2,
      color: t.muted,
    },
    kpiValue: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 30,
      lineHeight: 36,
      color: t.text,
    },
    kpiSub: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },
    trend: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderRadius: 10,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    trendText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 11 },
  });
