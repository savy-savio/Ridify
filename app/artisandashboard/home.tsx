import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { MyServices } from "../../components/artisan/my-services";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { AdBanner, type BannerAction } from "../../components/rental/ad-banner";
import { getErrorMessage } from "../../lib/api/client";
import { myServicesKey } from "../../lib/api/myServices";
import {
  useArtisanApplications,
  useArtisanVerification,
} from "../../lib/api/queries/artisan";
import { useAllJobs } from "../../lib/api/queries/job";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { firstImage } from "../../lib/image";
import { queryClient } from "../../lib/query-client";
import { useUserStore } from "../../store/user-store";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/** Photo tiles under the banner */
const TILES = [
  {
    id: "artisans",
    label: "Artisans",
    image: require("../../assets/categories/ads/jobs.jpg"),
    href: "/jobs/artisans",
  },
  {
    id: "homes",
    label: "Homes",
    image: require("../../assets/role/find-home.jpg"),
    href: "/artisandashboard/homes",
  },
  {
    id: "jobs",
    label: "All jobs",
    image: require("../../assets/role/find-work.jpg"),
    href: "/jobs/all",
  },
];

type FeatherName = keyof typeof Feather.glyphMap;

/* ------------------------------ Helpers ------------------------------ */

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "A";

const postedAgo = (iso?: string | null) => {
  if (!iso) return "";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "";
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

/* ------------------------------- Screen ------------------------------- */

export default function ArtisanDashboardHome() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const bannerWidth = width - SIDE * 2;
  const scrollRef = useRef<ScrollView>(null);
  const listY = useRef(0);

  const profile = useUserStore((s) => s.profile);
  const name = profile?.fullName?.trim() || "Artisan";
  const avatarUri = firstImage(profile?.image);

  const unreadCount = useUnreadNotificationCount().data ?? 0;
  const dashboard = useUserDashboard();
  const allJobs = useAllJobs();
  const { status: kyc, refetch: refetchKyc } = useArtisanVerification();
  const requests = useArtisanApplications();

  const [query, setQuery] = useState("");
  const [experience, setExperience] = useState("All");
  const [refreshing, setRefreshing] = useState(false);
  const [expOpen, setExpOpen] = useState(false);

  // every open job, newest first, joined from both sources without repeats
  const jobs = useMemo(() => {
    const seen = new Set<string>();
    return [...(dashboard.data?.jobs ?? []), ...(allJobs.data?.data ?? [])]
      .filter((j) => {
        if (seen.has(j._id)) return false;
        seen.add(j._id);
        return true;
      })
      .filter((j) => (j.status ?? "open") === "open" && !(j as any).isDeleted)
      .sort(
        (a, b) =>
          (new Date(b.createdAt).getTime() || 0) -
          (new Date(a.createdAt).getTime() || 0),
      );
  }, [dashboard.data, allJobs.data]);

  // filter chips come from the experience levels that exist on the jobs
  const experienceLevels = useMemo(() => {
    const levels = new Set<string>();
    jobs.forEach((j) => j.experience && levels.add(j.experience));
    return ["All", ...Array.from(levels)];
  }, [jobs]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((j) => {
      if (experience !== "All" && j.experience !== experience) return false;
      if (!q) return true;
      return (
        j.jobTitle?.toLowerCase().includes(q) ||
        j.aboutJob?.toLowerCase().includes(q) ||
        j.experience?.toLowerCase().includes(q)
      );
    });
  }, [jobs, query, experience]);

  const loading =
    (dashboard.isLoading || allJobs.isLoading) && jobs.length === 0;
  const failed = dashboard.isError && allJobs.isError && jobs.length === 0;
  const error = dashboard.error ?? allJobs.error;
  const allRequests = requests.data ?? [];
  const pendingCount = allRequests.filter(
    (r) => String(r.status ?? "pending").toLowerCase() === "pending",
  ).length;
  const filtering = query.trim().length > 0 || experience !== "All";

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      dashboard.refetch(),
      allJobs.refetch(),
      requests.refetch(),
      queryClient.refetchQueries({ queryKey: myServicesKey }),
      refetchKyc(),
    ]);
    setRefreshing(false);
  }, [dashboard, allJobs, requests, refetchKyc]);

  // The server only lets a verified artisan upload a service
  const uploadService = () => {
    if (kyc === "verified") {
      router.push("/upload-service" as Href);
      return;
    }
    if (kyc === "loading") {
      Alert.alert(
        "One moment",
        "We are checking your verification. Please try again shortly.",
      );
    } else if (kyc === "error") {
      Alert.alert(
        "Could not check your verification",
        "Please check your connection and try again.",
      );
    } else if (kyc === "review") {
      Alert.alert(
        "Verification in review",
        "You can upload a service once your artisan verification is approved. This usually takes 24–48 hours.",
      );
    } else {
      Alert.alert(
        "Verify your account first",
        "Complete artisan verification to upload a service.",
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Get verified",
            onPress: () => router.push("/artisan/personal-information" as Href),
          },
        ],
      );
    }
  };

  const scrollToJobs = () =>
    scrollRef.current?.scrollTo({
      y: Math.max(listY.current - 12, 0),
      animated: true,
    });

  // what each advert does for an artisan
  const onBannerAction = (_a: BannerAction, slideId: string) => {
    switch (slideId) {
      case "homes":
        router.navigate("/artisandashboard/homes" as Href);
        break;
      case "rentals":
        router.navigate("/artisandashboard/rentals" as Href);
        break;
      case "artisans":
        router.push("/jobs/artisans" as Href);
        break;
      default: // "jobs", "all-in-one"
        scrollToJobs();
    }
  };

  const gridWidth = (width - SIDE * 2 - GAP) / 2;
  const sections = (
    filtering
      ? [
          {
            title: `${visible.length} ${visible.length === 1 ? "job" : "jobs"} found`,
            data: visible,
          },
        ]
      : [
          { title: "Latest jobs", data: visible.slice(0, 2) },
          { title: "Recommended for you", data: visible.slice(2, 6) },
          { title: "More to explore", data: visible.slice(6) },
        ]
  ).filter((sec) => sec.data.length > 0);

  const clearFilters = () => {
    setQuery("");
    setExperience("All");
  };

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

          {/* profile + welcome back + notifications */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() =>
                router.navigate("/artisandashboard/profile" as Href)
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
              <Text style={styles.welcomeSmall}>Welcome back 👋</Text>
              <View style={styles.nameRow}>
                <Text style={styles.welcomeName} numberOfLines={1}>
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
            VERIFIED CLIENTS. STEADY WORK.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Find Your <Text style={{ color: ORANGE }}>Next Job</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search jobs by title or keyword"
              placeholderTextColor="#8A93A5"
              selectionColor={ORANGE}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={10}>
                <Feather name="x" size={16} color="#8A93A5" />
              </Pressable>
            )}
          </View>

          <View style={styles.locRow}>
            <Pressable
              style={styles.locSelect}
              onPress={() => setExpOpen(true)}
            >
              <View style={styles.pinCircle}>
                <Feather name="award" size={14} color={ORANGE} />
              </View>
              <Text style={styles.locText} numberOfLines={1}>
                {experience === "All" ? "All experience levels" : experience}
              </Text>
              <Feather name="chevron-down" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => router.navigate("/artisandashboard/saved" as Href)}
              accessibilityLabel="Saved"
            >
              <Feather name="heart" size={18} color={ink} />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={ORANGE}
            />
          }
        >
          {/* Verification banner (hidden once verified) */}
          {(kyc === "none" || kyc === "review") && (
            <Pressable
              style={({ pressed }) => [
                styles.kycBanner,
                kyc === "review" ? styles.kycReview : styles.kycNone,
                pressed && { opacity: 0.92 },
              ]}
              onPress={() => {
                if (kyc === "none")
                  router.push("/artisan/personal-information" as Href);
              }}
            >
              <View
                style={[
                  styles.kycIcon,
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
                <Text style={styles.kycTitle}>
                  {kyc === "review"
                    ? "Verification in review"
                    : "Get verified to start earning"}
                </Text>
                <Text style={styles.kycSub}>
                  {kyc === "review"
                    ? "We are checking your details. This usually takes 24–48 hours."
                    : "Complete artisan verification so you can upload your services."}
                </Text>
              </View>
              {kyc === "none" && (
                <Feather name="chevron-right" size={18} color={t.muted} />
              )}
            </Pressable>
          )}

          {/* Sliding advert banner */}
          <View style={styles.bannerWrap}>
            <AdBanner width={bannerWidth} onAction={onBannerAction} />
          </View>

          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Explore Ridify</Text>
          </View>
          <View style={styles.tiles}>
            {TILES.map((c) => (
              <Pressable
                key={c.id}
                style={styles.tile}
                onPress={() => router.navigate(c.href as Href)}
              >
                <View style={styles.tileImg}>
                  <Image
                    source={c.image}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={200}
                  />
                </View>
                <Text style={styles.tileText} numberOfLines={1}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.ownerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.ownerTitle}>Service requests</Text>
              <Text style={styles.ownerSub}>
                {requests.isLoading
                  ? "Checking…"
                  : `${pendingCount} new · ${allRequests.length} in total`}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.listBtn,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => router.push("/artisan-requests" as Href)}
            >
              <Feather name="inbox" size={15} color={t.onBtn} />
              <Text style={styles.listBtnText}>View all</Text>
            </Pressable>
          </View>

          <View style={[styles.ownerRow, styles.ownerRowTight]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.ownerTitle}>Upload a service</Text>
              <Text style={styles.ownerSub}>Let clients hire you directly</Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.listBtn,
                pressed && { opacity: 0.9 },
              ]}
              onPress={uploadService}
            >
              <Feather name="upload" size={15} color={t.onBtn} />
              <Text style={styles.listBtnText}>Upload</Text>
            </Pressable>
          </View>

          <MyServices />

          {/* Job list */}
          <View onLayout={(e) => (listY.current = e.nativeEvent.layout.y)} />

          {loading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 36 }} />
          ) : failed ? (
            <View style={styles.emptyCard}>
              <Feather name="wifi-off" size={24} color={ORANGE} />
              <Text style={styles.emptyTitle}>Couldn’t load jobs</Text>
              <Text style={styles.emptyText}>{getErrorMessage(error)}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() => {
                  dashboard.refetch();
                  allJobs.refetch();
                }}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : visible.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather
                name={filtering ? "search" : "briefcase"}
                size={24}
                color={ORANGE}
              />
              <Text style={styles.emptyTitle}>
                {filtering ? "No matching jobs" : "No jobs yet"}
              </Text>
              <Text style={styles.emptyText}>
                {filtering
                  ? "Try a different word or clear the filter."
                  : "New jobs from employers will appear here."}
              </Text>
              {filtering && (
                <Pressable style={styles.retryButton} onPress={clearFilters}>
                  <Text style={styles.retryText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          ) : (
            sections.map((sec) => (
              <React.Fragment key={sec.title}>
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>{sec.title}</Text>
                  {filtering && (
                    <Pressable onPress={clearFilters} hitSlop={10}>
                      <Text style={styles.sectionLink}>Clear</Text>
                    </Pressable>
                  )}
                </View>
                <View style={styles.grid}>
                  {sec.data.map((job) => (
                    <Pressable
                      key={job._id}
                      style={({ pressed }) => [
                        styles.card,
                        { width: gridWidth },
                        pressed && { opacity: 0.92 },
                      ]}
                      onPress={() =>
                        router.push({
                          pathname: "/jobs/details/[id]" as any,
                          params: { id: job._id },
                        })
                      }
                    >
                      <View style={styles.cardImage}>
                        {job.image ? (
                          <Image
                            source={{ uri: job.image }}
                            style={StyleSheet.absoluteFill}
                            contentFit="cover"
                          />
                        ) : (
                          <Feather
                            name="briefcase"
                            size={28}
                            color={t.accentText}
                          />
                        )}
                      </View>
                      <View style={styles.cardBody}>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {job.jobTitle}
                        </Text>
                        {!!job.experience && (
                          <Text style={styles.cardLevel} numberOfLines={1}>
                            {job.experience}
                          </Text>
                        )}
                        <Text style={styles.cardMuted} numberOfLines={1}>
                          {postedAgo(job.createdAt)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </React.Fragment>
            ))
          )}

          <Pressable
            style={({ pressed }) => [
              styles.myReqBtn,
              pressed && { opacity: 0.9 },
            ]}
            onPress={() => router.navigate("/artisandashboard/chats" as Href)}
          >
            <Feather name="message-circle" size={18} color={t.text} />
            <Text style={styles.myReqText}>My messages</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>

      {/* Experience picker */}
      <Modal
        visible={expOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setExpOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setExpOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Experience level</Text>
          <ScrollView style={{ maxHeight: 380 }} bounces={false}>
            {experienceLevels.map((l) => {
              const on = l === experience;
              return (
                <Pressable
                  key={l}
                  style={[styles.option, on && styles.optionOn]}
                  onPress={() => {
                    setExperience(l);
                    setExpOpen(false);
                  }}
                >
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>
                    {l === "All" ? "All experience levels" : l}
                  </Text>
                  {on && <Feather name="check" size={18} color={ORANGE} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    /* hero header (same look as the job seeker dashboard) */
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
    nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    verifiedChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: t.greenSoft,
    },
    verifiedText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 10.5,
      color: t.green,
    },
    welcomeName: {
      flexShrink: 1,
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
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 3,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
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

    scrollContent: {
      paddingHorizontal: SIDE,
      paddingTop: 22,
      paddingBottom: 32,
    },
    bannerWrap: { marginTop: 0 },

    /* verification banner */
    kycBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 18,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
    },
    kycNone: {
      backgroundColor: t.orangeSoft,
      borderColor: "rgba(255,133,0,0.35)",
    },
    kycReview: { backgroundColor: t.amberSoft, borderColor: t.cardBorder },
    kycIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    kycTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    kycSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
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
    ownerRowTight: { marginTop: 18, paddingTop: 18 },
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
    ownerSub: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    card: {
      borderRadius: 18,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    cardImage: {
      height: 112,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    cardBody: { padding: 11 },
    cardTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      lineHeight: 19,
      color: t.text,
    },
    cardLevel: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    cardMuted: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },
    /* empty / error */
    emptyCard: {
      alignItems: "center",
      gap: 8,
      paddingVertical: 32,
      paddingHorizontal: 22,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    emptyTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    emptyText: {
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    retryButton: {
      marginTop: 8,
      paddingHorizontal: 22,
      paddingVertical: 10,
      borderRadius: 18,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
  });
