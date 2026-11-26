import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { formatShortDate } from "../../lib/api/inspection";
import { useAgencyVerification } from "../../lib/api/queries/agency";
import { useEmployerVerification } from "../../lib/api/queries/employer";
import { useServerListings } from "../../lib/api/queries/job";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { ARTISAN_CATEGORIES } from "../../lib/artisan-categories";
import { firstImage } from "../../lib/image";
import { useUserStore } from "../../store/user-store";
import type { ListingStatus } from "../context/listingscontext";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;
const LISTING_PREVIEW = 3; // job posts shown before "See more"

type FeatherName = keyof typeof Feather.glyphMap;
type Verification = "loading" | "error" | "none" | "review" | "verified";

/* ------------------------------ Helpers ------------------------------ */

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "H";

interface QuickAction {
  id: string;
  icon: FeatherName;
  label: string;
  onPress: () => void;
}

const EXPLORE: {
  id: string;
  icon: FeatherName;
  title: string;
  sub: string;
  route: string;
}[] = [
  {
    id: "jobs",
    icon: "briefcase",
    title: "Browse jobs",
    sub: "See what others are hiring for",
    route: "/employerdashboard/jobs",
  },
  {
    id: "homes",
    icon: "home",
    title: "Browse homes",
    sub: "Verified rentals across Nigeria",
    route: "/employerdashboard/homes",
  },
  {
    id: "saved",
    icon: "heart",
    title: "Saved homes",
    sub: "Places you have saved",
    route: "/employerdashboard/saved",
  },
];

/* ------------------------------- Screen ------------------------------- */

export default function EmployerDashboardHome() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const profile = useUserStore((s) => s.profile);
  const name = profile?.fullName?.trim() || "Employer";
  const avatarUri = firstImage(profile?.image);

  // An employer can be a company or a job agency: whichever one submitted KYC counts
  const employer = useEmployerVerification();
  const agency = useAgencyVerification();
  const kyc: Verification =
    employer.status === "verified" || agency.status === "verified"
      ? "verified"
      : employer.status === "review" || agency.status === "review"
        ? "review"
        : employer.status === "loading" || agency.status === "loading"
          ? "loading"
          : employer.status === "error" && agency.status === "error"
            ? "error"
            : "none";

  const { listings, isLoading, isError, refetch } = useServerListings();
  const unread = useUnreadNotificationCount();
  const unreadCount = unread.data ?? 0;

  const openCount = listings.filter((l) => l.status === "open").length;
  const filledCount = listings.filter((l) => l.status === "filled").length;
  const recent = listings.slice(0, LISTING_PREVIEW);

  const [artisanQuery, setArtisanQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      refetch(),
      employer.refetch(),
      agency.refetch(),
      unread.refetch(),
    ]);
    setRefreshing(false);
  }, [refetch, employer, agency, unread]);

  // open the artisan results for a city or state
  const searchArtisans = () => {
    const q = artisanQuery.trim();
    if (q.length < 2) return;
    router.push({ pathname: "/jobs/category/[id]", params: { id: "all", q } });
  };

  const ACTIONS: QuickAction[] = [
    {
      id: "listings",
      icon: "list",
      label: "My listings",
      onPress: () => router.push("/jobs/mylistings" as Href),
    },
    {
      id: "artisans",
      icon: "users",
      label: "Artisans",
      onPress: () => router.push("/jobs/artisans" as Href),
    },
    {
      id: "chats",
      icon: "message-circle",
      label: "Messages",
      onPress: () => router.navigate("/employerdashboard/chats" as Href),
    },
    {
      id: "jobs",
      icon: "briefcase",
      label: "Browse jobs",
      onPress: () => router.navigate("/employerdashboard/jobs" as Href),
    },
  ];

  const statusTone = (status: ListingStatus) => {
    switch (status) {
      case "open":
        return { label: "Open", bg: t.greenSoft, fg: t.green };
      case "paused":
        return { label: "Paused", bg: t.amberSoft, fg: t.amber };
      case "filled":
        return { label: "Filled", bg: t.blueSoft, fg: t.blue };
      case "closed":
        return { label: "Closed", bg: t.fill, fg: t.muted };
      default:
        return { label: "Archived", bg: t.fill, fg: t.muted };
    }
  };

  const SectionHeader = ({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <Pressable onPress={onSeeAll} hitSlop={10}>
          <Text style={styles.seeAll}>See more</Text>
        </Pressable>
      )}
    </View>
  );

  const StatCard = ({
    icon,
    label,
    value,
    tint,
    soft,
  }: {
    icon: FeatherName;
    label: string;
    value: number;
    tint: string;
    soft: string;
  }) => (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: soft }]}>
        <Feather name={icon} size={16} color={tint} />
      </View>
      <Text style={styles.statValue}>{isLoading ? "–" : value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header: avatar, greeting and the notification bell */}
        <View style={styles.header}>
          <Pressable
            style={styles.profileRow}
            onPress={() => router.navigate("/employerdashboard/profile" as Href)}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>{initialsOf(name)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{greeting()}</Text>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                {kyc === "verified" && (
                  <View style={styles.verifiedChip}>
                    <Feather name="check-circle" size={11} color={t.green} />
                    <Text style={styles.verifiedText}>Verified</Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.bellButton, pressed && { opacity: 0.85 }]}
            onPress={() => router.push("/notifications" as Href)}
            accessibilityLabel="Notifications"
          >
            <Feather name="bell" size={20} color={t.text} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ORANGE} />
          }
        >
          {/* Verification banner (hidden once verified) */}
          {(kyc === "none" || kyc === "review") && (
            <Pressable
              style={({ pressed }) => [
                styles.banner,
                kyc === "review" ? styles.bannerReview : styles.bannerNone,
                pressed && { opacity: 0.92 },
              ]}
              onPress={() => {
                if (kyc === "none") router.push("/employer/personal-information" as Href);
              }}
            >
              <View
                style={[
                  styles.bannerIcon,
                  { backgroundColor: kyc === "review" ? t.amberSoft : t.orangeSoft },
                ]}
              >
                <Feather
                  name={kyc === "review" ? "clock" : "shield"}
                  size={18}
                  color={kyc === "review" ? t.amber : t.accentText}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerTitle}>
                  {kyc === "review" ? "Verification in review" : "Verify your business"}
                </Text>
                <Text style={styles.bannerSub}>
                  {kyc === "review"
                    ? "We are checking your details. This usually takes 24–48 hours."
                    : "Complete verification to build trust with the people you hire."}
                </Text>
              </View>
              {kyc === "none" && <Feather name="chevron-right" size={18} color={t.muted} />}
            </Pressable>
          )}

          {/* Primary action */}
          <Pressable
            style={({ pressed }) => [styles.postCard, pressed && { opacity: 0.92 }]}
            onPress={() => router.push("/jobs/post" as Href)}
          >
            <View style={styles.postIcon}>
              <Feather name="plus" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.postTitle}>Post a job</Text>
              <Text style={styles.postSub}>Hire verified skilled workers</Text>
            </View>
            <Feather name="arrow-right" size={20} color="#FFFFFF" />
          </Pressable>

          {/* Overview */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader title="Overview" />
          </View>
          <View style={styles.statsRow}>
            <StatCard
              icon="briefcase"
              label="Open jobs"
              value={openCount}
              tint={t.accentText}
              soft={t.orangeSoft}
            />
            <StatCard
              icon="check-circle"
              label="Filled"
              value={filledCount}
              tint={t.green}
              soft={t.greenSoft}
            />
            <StatCard
              icon="layers"
              label="All listings"
              value={listings.length}
              tint={t.blue}
              soft={t.blueSoft}
            />
          </View>

          {/* Quick actions */}
          <View style={styles.actionsRow}>
            {ACTIONS.map((a) => (
              <Pressable
                key={a.id}
                style={({ pressed }) => [styles.actionItem, pressed && { opacity: 0.85 }]}
                onPress={a.onPress}
              >
                <View style={styles.actionTile}>
                  <Feather name={a.icon} size={20} color={t.accentText} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  {a.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Recent job posts */}
          <SectionHeader
            title="Recent job posts"
            onSeeAll={listings.length > 0 ? () => router.push("/jobs/mylistings" as Href) : undefined}
          />
          {isLoading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 20 }} />
          ) : isError ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>We couldn’t load your job posts.</Text>
              <Pressable onPress={() => refetch()} hitSlop={8}>
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
            </View>
          ) : recent.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="briefcase" size={22} color={t.muted} />
              <Text style={styles.emptyTitle}>No job posts yet</Text>
              <Text style={styles.emptyText}>
                Post your first job and applicants will show up here.
              </Text>
              <Pressable onPress={() => router.push("/jobs/post" as Href)} hitSlop={8}>
                <Text style={styles.retry}>Post a job</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.listCard}>
              {recent.map((l, i) => {
                const tone = statusTone(l.status);
                return (
                  <Pressable
                    key={l.id}
                    style={({ pressed }) => [
                      styles.listRow,
                      i < recent.length - 1 && styles.listRowDivider,
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() => router.push(`/jobs/${l.id}/applicants` as Href)}
                  >
                    {l.photos[0] ? (
                      <Image source={{ uri: l.photos[0] }} style={styles.jobThumb} contentFit="cover" />
                    ) : (
                      <View style={[styles.jobThumb, styles.jobThumbFallback]}>
                        <Feather name="briefcase" size={18} color={t.accentText} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {l.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        Posted {formatShortDate(new Date(l.createdAt).toISOString())} · View applicants
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.pillText, { color: tone.fg }]}>{tone.label}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Find artisans to hire */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader title="Find artisans" onSeeAll={() => router.push("/jobs/artisans" as Href)} />
          </View>
          <View style={styles.search}>
            <Feather name="search" size={18} color={t.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Find artisans in a city or state"
              placeholderTextColor={t.w(0.4)}
              selectionColor={ORANGE}
              value={artisanQuery}
              onChangeText={setArtisanQuery}
              onSubmitEditing={searchArtisans}
              returnKeyType="search"
              autoCorrect={false}
            />
            {artisanQuery.length > 0 && (
              <Pressable onPress={() => setArtisanQuery("")} hitSlop={10}>
                <Feather name="x-circle" size={18} color={t.muted} />
              </Pressable>
            )}
          </View>

          <View style={styles.categoryGrid}>
            {ARTISAN_CATEGORIES.map((c) => (
              <Pressable
                key={c.id}
                style={styles.categoryItem}
                onPress={() => router.push(`/jobs/category/${c.id}` as Href)}
              >
                <View
                  style={[
                    styles.categoryTile,
                    {
                      backgroundColor: `${t.tone(c.color)}26`,
                      borderColor: `${t.tone(c.color)}40`,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name={c.icon} size={28} color={t.tone(c.color)} />
                </View>
                <Text style={styles.categoryLabel} numberOfLines={1}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Employers can still look for other jobs and for a home */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader title="Explore" />
          </View>
          <View style={styles.listCard}>
            {EXPLORE.map((a, i) => (
              <Pressable
                key={a.id}
                style={({ pressed }) => [
                  styles.listRow,
                  i < EXPLORE.length - 1 && styles.listRowDivider,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => router.navigate(a.route as Href)}
              >
                <View style={styles.exploreIcon}>
                  <Feather name={a.icon} size={18} color={t.accentText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{a.title}</Text>
                  <Text style={styles.rowSub}>{a.sub}</Text>
                </View>
                <Feather name="chevron-right" size={18} color={t.muted} />
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    /* header */
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    profileRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
    avatar: { width: 48, height: 48, borderRadius: 24 },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.2)",
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.4)",
    },
    avatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 16, color: t.accentText },
    greeting: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
    name: { flexShrink: 1, fontFamily: "PlusJakartaSans-Bold", fontSize: 17, color: t.text },
    verifiedChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: t.greenSoft,
    },
    verifiedText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 10.5, color: t.green },
    bellButton: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    bellBadge: {
      position: "absolute",
      top: 7,
      right: 7,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    bellBadgeText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 9, color: "#FFFFFF" },

    scrollContent: { paddingTop: 20, paddingBottom: 32 },

    /* verification banner */
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: 20,
      marginBottom: 18,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
    },
    bannerNone: { backgroundColor: t.orangeSoft, borderColor: "rgba(255,133,0,0.35)" },
    bannerReview: { backgroundColor: t.amberSoft, borderColor: t.cardBorder },
    bannerIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    bannerSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },

    /* post a job */
    postCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginHorizontal: 20,
      padding: 16,
      borderRadius: 22,
      backgroundColor: ORANGE,
      shadowColor: ORANGE,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 14,
      elevation: 6,
    },
    postIcon: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.22)",
    },
    postTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: "#FFFFFF" },
    postSub: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: "#FFFFFF",
    },

    /* section headers */
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginHorizontal: 20,
      marginBottom: 14,
    },
    sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
    seeAll: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: ORANGE },

    /* stats */
    statsRow: { flexDirection: "row", gap: 12, marginHorizontal: 20 },
    statCard: {
      flex: 1,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    statIcon: {
      width: 32,
      height: 32,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
    },
    statValue: { marginTop: 12, fontFamily: "PlusJakartaSans-Bold", fontSize: 24, color: t.text },
    statLabel: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },

    /* quick actions */
    actionsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginHorizontal: 20,
      marginTop: 20,
      marginBottom: 26,
    },
    actionItem: { width: "23%", alignItems: "center", gap: 8 },
    actionTile: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.25)",
    },
    actionLabel: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11.5, color: t.textSoft },

    /* grouped lists */
    listCard: {
      marginHorizontal: 20,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      overflow: "hidden",
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    listRowDivider: { borderBottomWidth: 1, borderBottomColor: t.divider },
    rowTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    rowSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    jobThumb: { width: 44, height: 44, borderRadius: 14 },
    jobThumbFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    exploreIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    pill: { borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11.5 },

    /* empty / error */
    emptyCard: {
      marginHorizontal: 20,
      alignItems: "center",
      gap: 6,
      paddingVertical: 24,
      paddingHorizontal: 20,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    emptyTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    emptyText: {
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12.5,
      color: t.muted,
    },
    retry: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: ORANGE },

    /* find artisans */
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginHorizontal: 20,
      paddingHorizontal: 14,
      height: 48,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    searchInput: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.text,
    },
    categoryGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 18,
      marginHorizontal: 20,
      marginTop: 18,
    },
    categoryItem: { width: "23%", alignItems: "center", gap: 8 },
    categoryTile: {
      width: 62,
      height: 62,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
    categoryLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.w(0.85),
    },
  });