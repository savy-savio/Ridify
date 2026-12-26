import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { AdBanner, type BannerAction } from "../../components/rental/ad-banner";
import { Skeleton, SkeletonGroup } from "../../components/ui/skeleton";
import { formatShortDate } from "../../lib/api/inspection";
import { useAgencyVerification } from "../../lib/api/queries/agency";
import { useEmployerVerification } from "../../lib/api/queries/employer";
import { useAllJobs, useServerListings } from "../../lib/api/queries/job";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { firstImage } from "../../lib/image";
import { usePostJobGuard } from "../../lib/use-post-job-guard";
import { useUserStore } from "../../store/user-store";
import { useListings, type ListingStatus } from "../context/listingscontext";

const ORANGE = AUTH.orange;
const SIDE = 20; // side padding of the page
const GAP = 12; // space between cards
const JOB_PREVIEW = 3; // of my jobs shown under the overview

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

/* ------------------------------- Screen ------------------------------- */

export default function EmployerDashboardHome() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";

  const profile = useUserStore((s) => s.profile);
  const name = profile?.fullName?.trim() || "Employer";
  const avatarUri = firstImage(profile?.image);

  // An employer can be a company or a job agency: whichever one submitted KYC counts
  const employer = useEmployerVerification();
  const agency = useAgencyVerification();
  const { requireKyc } = usePostJobGuard(); // jobs can only be posted once verified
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

  // MY jobs (only the ones I posted), plus the ones saved on this phone
  const server = useServerListings();
  const { listings: localListings } = useListings();
  const listings = useMemo(
    () =>
      [...server.listings, ...localListings.filter((l) => !l.fromServer)].sort(
        (a, b) => b.createdAt - a.createdAt,
      ),
    [server.listings, localListings],
  );
  const { isLoading, refetch } = server;

  // EVERY job on Ridify (from all employers) that is still open
  const allJobs = useAllJobs();
  const platformOpenCount = useMemo(
    () =>
      (allJobs.data?.data ?? []).filter((j) => {
        const row = j as { status?: string; isDeleted?: boolean };
        return !row.isDeleted && (!row.status || row.status === "open");
      }).length,
    [allJobs.data],
  );

  const unread = useUnreadNotificationCount();
  const unreadCount = unread.data ?? 0;

  const filledCount = listings.filter((l) => l.status === "filled").length;
  const recent = listings.slice(0, JOB_PREVIEW);

  const [artisanQuery, setArtisanQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      refetch(),
      employer.refetch(),
      agency.refetch(),
      unread.refetch(),
      allJobs.refetch(),
    ]);
    setRefreshing(false);
  }, [refetch, employer, agency, unread, allJobs]);

  // open the artisan results for a city or state
  const searchArtisans = () => {
    const q = artisanQuery.trim();
    if (q.length < 2) return;
    router.push({ pathname: "/jobs/category/[id]", params: { id: "all", q } });
  };

  // what each advert does on the employer dashboard
  const onBannerAction = (_a: BannerAction, slideId: string) => {
    if (slideId === "homes")
      router.navigate("/employerdashboard/homes" as Href);
    else if (slideId === "rentals")
      router.navigate("/employerdashboard/rentals" as Href);
    else if (slideId === "artisans") router.push("/jobs/artisans" as Href);
    else if (slideId === "jobs")
      router.navigate("/employerdashboard/jobs" as Href);
    // "all-in-one" is only a welcome advert: it has nowhere to go
  };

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

  const SectionHead = ({
    title,
    onSeeAll,
    first,
  }: {
    title: string;
    onSeeAll?: () => void;
    first?: boolean;
  }) => (
    <View style={[styles.sectionHead, first && { marginTop: 22 }]}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onSeeAll && (
        <Pressable onPress={onSeeAll} hitSlop={10}>
          <Text style={styles.sectionLink}>See more</Text>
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
    loading,
  }: {
    icon: FeatherName;
    label: string;
    value: number;
    tint: string;
    soft: string;
    loading: boolean;
  }) => (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: soft }]}>
        <Feather name={icon} size={16} color={tint} />
      </View>
      <Text style={styles.statValue}>{loading ? "–" : value}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.isDark ? "light" : "dark"}
        backgroundColor={t.isDark ? "#001D40" : "#FFFFFF"}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["left", "right"]}>
        {/* Welcome header */}
        <LinearGradient
          colors={t.isDark ? ["#001D40", "#1C2435"] : ["#FFFFFF", "#FFF1E0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.heroBlobA} />
          <View style={styles.heroBlobB} />

          {/* profile + welcome back */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() =>
                router.navigate("/employerdashboard/profile" as Href)
              }
              style={styles.avatarRing}
              accessibilityLabel="Open profile"
            >
              {avatarUri ? (
                <Image
                  source={{ uri: avatarUri }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarImg, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                </View>
              )}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.welcomeSmall}>{greeting()} 👋</Text>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <Text
                  style={[styles.welcomeName, { flexShrink: 1 }]}
                  numberOfLines={1}
                >
                  {name}
                </Text>
                {kyc === "verified" && (
                  <Feather name="check-circle" size={14} color={t.green} />
                )}
              </View>
            </View>
            <Pressable
              onPress={() => router.push("/notifications" as Href)}
              style={styles.roundBtn}
              accessibilityLabel="Notifications"
            >
              <Feather name="bell" size={18} color={ink} />
              {unreadCount > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            VERIFIED TALENT. TRUSTED HIRES.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Hire Your Next <Text style={{ color: ORANGE }}>Artisan</Text>
          </Text>

          {/* search artisans */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={artisanQuery}
              onChangeText={setArtisanQuery}
              onSubmitEditing={searchArtisans}
              placeholder="Find artisans in a city or state"
              placeholderTextColor="#8A93A5"
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
            />
            {!!artisanQuery && (
              <Pressable onPress={() => setArtisanQuery("")} hitSlop={10}>
                <Feather name="x" size={16} color="#8A93A5" />
              </Pressable>
            )}
          </View>

          {/* post a job + saved */}
          <View style={styles.locRow}>
            <Pressable
              style={styles.locSelect}
              onPress={() =>
                requireKyc(() => router.push("/jobs/post" as Href))
              }
            >
              <View style={styles.pinCircle}>
                <Feather name="plus" size={15} color={ORANGE} />
              </View>
              <Text style={styles.locText} numberOfLines={1}>
                Post a job
              </Text>
              <Feather name="arrow-right" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() =>
                router.navigate("/employerdashboard/saved" as Href)
              }
              accessibilityLabel="Saved"
            >
              <Feather name="heart" size={18} color={ink} />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ORANGE}
            />
          }
        >
          {/* Sliding advert banner */}
          <View style={styles.bannerWrap}>
            <AdBanner width={width - SIDE * 2} onAction={onBannerAction} />
          </View>

          {/* Verification banner (hidden once verified) */}
          {(kyc === "none" || kyc === "review") && (
            <Pressable
              style={({ pressed }) => [
                styles.banner,
                kyc === "review" ? styles.bannerReview : styles.bannerNone,
                pressed && { opacity: 0.92 },
              ]}
              onPress={() => {
                if (kyc === "none")
                  router.push("/employer/personal-information" as Href);
              }}
            >
              <View
                style={[
                  styles.bannerIcon,
                  {
                    backgroundColor:
                      kyc === "review" ? t.amberSoft : t.orangeSoft,
                  },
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
                  {kyc === "review"
                    ? "Verification in review"
                    : "Verify your business"}
                </Text>
                <Text style={styles.bannerSub}>
                  {kyc === "review"
                    ? "We are checking your details. This usually takes 24–48 hours."
                    : "Complete verification to build trust with the people you hire."}
                </Text>
              </View>
              {kyc === "none" && (
                <Feather name="chevron-right" size={18} color={t.muted} />
              )}
            </Pressable>
          )}

          {/* Overview */}
          <SectionHead title="Overview" first />
          <View style={styles.statsRow}>
            <StatCard
              icon="briefcase"
              label="Open jobs"
              value={platformOpenCount}
              tint={t.accentText}
              soft={t.orangeSoft}
              loading={allJobs.isLoading}
            />
            <StatCard
              icon="check-circle"
              label="Filled"
              value={filledCount}
              tint={t.green}
              soft={t.greenSoft}
              loading={isLoading}
            />
            <StatCard
              icon="layers"
              label="My listings"
              value={listings.length}
              tint={t.blue}
              soft={t.blueSoft}
              loading={isLoading}
            />
          </View>

          {/* The last three jobs I posted */}
          <SectionHead
            title="My recent jobs"
            onSeeAll={
              listings.length > JOB_PREVIEW
                ? () => router.push("/jobs/mylistings" as Href)
                : undefined
            }
          />
          {isLoading ? (
            <SkeletonGroup label="Loading your jobs" style={styles.listCard}>
              {[0, 1, 2].map((i) => (
                <View
                  key={i}
                  style={[styles.listRow, i < 2 && styles.listRowDivider]}
                >
                  <Skeleton width={44} height={44} radius={14} />
                  <View style={{ flex: 1, gap: 7 }}>
                    <Skeleton width="60%" height={13} />
                    <Skeleton width="80%" height={11} />
                  </View>
                  <Skeleton width={54} height={22} radius={11} />
                </View>
              ))}
            </SkeletonGroup>
          ) : server.isError && recent.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="wifi-off" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>Couldn’t load your jobs</Text>
              <Pressable style={styles.retry} onPress={() => refetch()}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : recent.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="briefcase" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>No jobs posted yet</Text>
              <Text style={styles.emptySub}>
                Post your first job and applicants will show up here.
              </Text>
              <Pressable
                style={styles.retry}
                onPress={() =>
                  requireKyc(() => router.push("/jobs/post" as Href))
                }
              >
                <Text style={styles.retryText}>Post a job</Text>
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
                    onPress={() =>
                      router.push(
                        (l.fromServer
                          ? `/jobs/${l.id}/applicants`
                          : `/jobs/${l.id}`) as Href,
                      )
                    }
                  >
                    {l.photos[0] ? (
                      <Image
                        source={{ uri: l.photos[0] }}
                        style={styles.jobThumb}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.jobThumb, styles.jobThumbFallback]}>
                        <Feather
                          name="briefcase"
                          size={18}
                          color={t.accentText}
                        />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {l.title}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        Posted{" "}
                        {formatShortDate(new Date(l.createdAt).toISOString())}
                        {l.fromServer ? " · View applicants" : ""}
                      </Text>
                    </View>
                    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.pillText, { color: tone.fg }]}>
                        {tone.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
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
    },
    avatarImg: { width: "100%", height: "100%", borderRadius: 24 },
    avatarFallback: {
      backgroundColor: "rgba(255,133,0,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.isDark ? "#FFB866" : "#E36F00",
    },
    welcomeSmall: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12.5,
      color: t.isDark ? "rgba(255,255,255,0.72)" : "#5D6577",
    },
    welcomeName: {
      marginTop: 1,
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

    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      height: 52,
      borderRadius: 16,
      paddingHorizontal: 16,
      backgroundColor: "#FFFFFF",
      borderWidth: 1,
      borderColor: t.isDark ? "#FFFFFF" : "#E5E7EB",
    },
    searchInput: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: "#1C2435",
      paddingVertical: 0,
    },

    locRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 12,
    },
    locSelect: {
      flex: 1,
      height: 50,
      borderRadius: 16,
      paddingLeft: 8,
      paddingRight: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },
    pinCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,133,0,0.2)" : "#FFF1E0",
    },
    locText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 13.5,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },
    heartBtn: {
      width: 50,
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },

    bannerWrap: { marginTop: 0 },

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

    tiles: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 10,
    },
    tile: {
      width: "31.8%",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      overflow: "hidden",
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
    },
    tileOn: { borderColor: ORANGE, backgroundColor: t.orangeSoft },
    tileImg: { height: 84, backgroundColor: t.w(0.06) },
    tileText: {
      textAlign: "center",
      paddingVertical: 9,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.text,
      borderTopWidth: 1,
      borderTopColor: t.cardBorder,
    },
    tileTextOn: { color: t.accentText, fontFamily: "PlusJakartaSans-Bold" },

    ownerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 26,
      paddingTop: 22,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
    },
    ownerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    ownerLinks: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginTop: 4,
    },
    ownerLink: { flexDirection: "row", alignItems: "center", gap: 4 },
    badge: {
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 5,
      backgroundColor: ORANGE,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 10,
      color: "#FFFFFF",
    },
    myReqBtn: {
      marginTop: 28,
      height: 54,
      borderRadius: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    myReqText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    ownerLinkText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    listBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 46,
      paddingHorizontal: 18,
      borderRadius: 16,
      backgroundColor: t.btn,
    },
    listBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: t.onBtn,
    },

    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },

    center: {
      alignItems: "center",
      paddingVertical: 50,
      paddingHorizontal: 24,
    },
    emptyIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    emptyTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    emptySub: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 19,
      color: t.muted,
    },
    retry: {
      marginTop: 16,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 14,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
    more: {
      marginTop: 18,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    moreText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },

    backdrop: { flex: 1, backgroundColor: t.scrim },
    sheet: {
      backgroundColor: t.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    handle: {
      alignSelf: "center",
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.w(0.25),
      marginBottom: 14,
    },
    sheetTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
      marginBottom: 8,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 15,
      paddingHorizontal: 12,
      borderRadius: 14,
    },
    optionOn: { backgroundColor: t.orangeSoft },
    optionText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 15,
      color: t.text,
    },
    optionTextOn: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },

    /* ---- employer extras ---- */
    // verification banner
    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 18,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
    },
    bannerNone: {
      backgroundColor: t.orangeSoft,
      borderColor: "rgba(255,133,0,0.35)",
    },
    bannerReview: { backgroundColor: t.amberSoft, borderColor: t.cardBorder },
    bannerIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    bannerSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    // overview cards
    statsRow: { flexDirection: "row", gap: 12 },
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
    statValue: {
      marginTop: 12,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 24,
      color: t.text,
    },
    statLabel: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },
    // quick actions
    actionsRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 20,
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
    actionLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11.5,
      color: t.textSoft,
    },
    // grouped lists
    listCard: {
      borderRadius: 22,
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
    rowTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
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
    // artisan category tiles (an icon on a tinted background)
    tileIcon: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
  });
