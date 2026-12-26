import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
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
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { RentalGridSkeleton } from "../../components/rental/rental-skeletons";
import { getErrorMessage } from "../../lib/api/client";
import { useAllJobs } from "../../lib/api/queries/job";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { usePostJobGuard } from "../../lib/use-post-job-guard";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/* ------------------------------- Data ------------------------------- */
type SortId = "newest" | "oldest";

const SORTS: { id: SortId; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
];

/** The two tiles under the header (same look as the category tiles on Homes) */
const SHORTCUTS: {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  href: string;
}[] = [
  { label: "My listings", icon: "briefcase", href: "/jobs/mylistings" },
  { label: "Post a job", icon: "plus-circle", href: "/jobs/post" },
];

/** One card on the screen */
interface JobItem {
  id: string;
  title: string;
  about: string;
  experience?: string;
  image?: string;
  createdAt: number;
}

/* ------------------------------ Helpers ------------------------------ */
const postedAgo = (ms: number) => {
  if (!ms) return "";
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

/* ------------------------------- Card ------------------------------- */
const JobCard = ({
  item,
  width,
  onPress,
}: {
  item: JobItem;
  width: number;
  onPress: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const ago = postedAgo(item.createdAt);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { width },
        pressed && { opacity: 0.92 },
      ]}
    >
      <View style={styles.cardImageBox}>
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.cardImage}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={[styles.cardImage, styles.cardImageFallback]}>
            <Feather name="briefcase" size={28} color={ORANGE} />
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        {!!item.experience && (
          <Text style={styles.cardTag} numberOfLines={1}>
            {item.experience}
          </Text>
        )}
        <Text style={styles.cardName} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.cardAbout} numberOfLines={2}>
          {item.about}
        </Text>
        {!!ago && (
          <View style={styles.cardAgoRow}>
            <Feather name="clock" size={11} color={t.muted} />
            <Text style={styles.cardAgo}>{ago}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
};

/* ------------------------------- Screen ------------------------------- */
/**
 * Jobs, inside the employer dashboard (a hidden tab):
 * the same layout as the Homes page.
 */
const EmployerJobs = () => {
  const { requireKyc } = usePostJobGuard(); // jobs can only be posted once verified
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const { width } = useWindowDimensions();

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortId>("newest");
  const [sortOpen, setSortOpen] = useState(false);

  // jobs come from the dashboard and from allJobs, joined without repeats
  const dashboard = useUserDashboard();
  const allJobs = useAllJobs();

  const items: JobItem[] = useMemo(() => {
    const seen = new Set<string>();
    return [...(dashboard.data?.jobs ?? []), ...(allJobs.data?.data ?? [])]
      .filter((j) => {
        if (seen.has(j._id)) return false;
        seen.add(j._id);
        return true;
      })
      .filter((j) => (j.status ?? "open") === "open" && !(j as any).isDeleted)
      .map((j) => ({
        id: j._id,
        title: j.jobTitle,
        about: j.aboutJob,
        experience: j.experience || undefined,
        image: j.image || undefined,
        createdAt: new Date(j.createdAt).getTime() || 0,
      }));
  }, [dashboard.data, allJobs.data]);

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = items.filter(
      (j) =>
        !q ||
        [j.title, j.about, j.experience ?? ""].some((s) =>
          s.toLowerCase().includes(q),
        ),
    );
    list = [...list].sort((a, b) =>
      sort === "newest" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt,
    );
    return list;
  }, [items, search, sort]);

  const isFiltering = search.trim().length > 0;

  // On the plain view the jobs are split in two: the newest, then the rest
  const { featured, rest } = useMemo(() => {
    if (isFiltering)
      return { featured: [] as JobItem[], rest: [] as JobItem[] };
    const count = Math.min(4, Math.ceil(results.length / 2));
    return { featured: results.slice(0, count), rest: results.slice(count) };
  }, [results, isFiltering]);

  const loading =
    (dashboard.isLoading || allJobs.isLoading) && items.length === 0;
  const failed = dashboard.isError && allJobs.isError && items.length === 0;
  const error = dashboard.error ?? allJobs.error;
  const refreshing =
    (dashboard.isRefetching || allJobs.isRefetching) && !loading;
  const refetchAll = () => {
    dashboard.refetch();
    allJobs.refetch();
  };

  const gridWidth = (width - SIDE * 2 - GAP) / 2;

  const renderCard = (j: JobItem) => (
    <JobCard
      key={j.id}
      item={j}
      width={gridWidth}
      onPress={() =>
        router.push({
          pathname: "/jobs/details/[id]" as any,
          params: { id: j.id },
        })
      }
    />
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

          {/* back + title (Jobs is opened from the dashboard, it is not a tab) */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.navigate("/employerdashboard/home" as Href)
              }
              style={styles.roundBtn}
              accessibilityLabel="Go back"
            >
              <Feather name="chevron-left" size={20} color={ink} />
            </Pressable>
            <Text style={styles.welcomeName} numberOfLines={1}>
              Jobs
            </Text>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            VERIFIED JOBS. TRUSTED EMPLOYERS.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Find Your Next <Text style={{ color: ORANGE }}>Job</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search job title or keyword..."
              placeholderTextColor="#8A93A5"
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
            />
            {!!search && (
              <Pressable onPress={() => setSearch("")} hitSlop={10}>
                <Feather name="x" size={16} color="#8A93A5" />
              </Pressable>
            )}
          </View>

          {/* sort */}
          <View style={styles.locRow}>
            <Pressable
              style={styles.locSelect}
              onPress={() => setSortOpen(true)}
            >
              <View style={styles.pinCircle}>
                <Feather name="sliders" size={14} color={ORANGE} />
              </View>
              <Text style={styles.locText} numberOfLines={1}>
                {SORTS.find((s) => s.id === sort)?.label}
              </Text>
              <Feather name="chevron-down" size={18} color={ink} />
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
              onRefresh={refetchAll}
              tintColor={ORANGE}
            />
          }
        >
          {/* Shortcuts */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Quick links</Text>
          </View>
          <View style={styles.tiles}>
            {SHORTCUTS.map((c) => (
              <Pressable
                key={c.label}
                onPress={() =>
                  c.href === "/jobs/post"
                    ? requireKyc(() => router.push(c.href as Href))
                    : router.push(c.href as Href)
                }
                style={[styles.tile, styles.tileWide]}
              >
                <View style={styles.tileImg}>
                  <View style={styles.tileIcon}>
                    <Feather name={c.icon} size={28} color={ORANGE} />
                  </View>
                </View>
                <Text style={styles.tileText} numberOfLines={1}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Results */}
          <View>
            {loading ? (
              <RentalGridSkeleton count={6} />
            ) : failed ? (
              <View style={styles.center}>
                <View style={styles.emptyIcon}>
                  <Feather name="wifi-off" size={24} color={ORANGE} />
                </View>
                <Text style={styles.emptyTitle}>Couldn’t load jobs</Text>
                <Text style={styles.emptySub}>{getErrorMessage(error)}</Text>
                <Pressable style={styles.retry} onPress={refetchAll}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : results.length === 0 ? (
              <View style={styles.center}>
                <View style={styles.emptyIcon}>
                  <Feather name="search" size={24} color={ORANGE} />
                </View>
                <Text style={styles.emptyTitle}>
                  {isFiltering ? "No jobs match" : "No jobs yet"}
                </Text>
                <Text style={styles.emptySub}>
                  {isFiltering
                    ? "Try a different search."
                    : "New jobs from employers will appear here."}
                </Text>
                {isFiltering && (
                  <Pressable style={styles.retry} onPress={() => setSearch("")}>
                    <Text style={styles.retryText}>Clear search</Text>
                  </Pressable>
                )}
              </View>
            ) : isFiltering ? (
              <>
                <View style={styles.sectionHead}>
                  <Text style={styles.sectionTitle}>
                    {`Results for “${search.trim()}” · ${results.length}`}
                  </Text>
                  <Pressable onPress={() => setSearch("")} hitSlop={10}>
                    <Text style={styles.sectionLink}>Clear</Text>
                  </Pressable>
                </View>
                <View style={styles.grid}>{results.map(renderCard)}</View>
              </>
            ) : (
              <>
                {featured.length > 0 && (
                  <>
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>Latest jobs</Text>
                    </View>
                    <View style={styles.grid}>{featured.map(renderCard)}</View>
                  </>
                )}
                {rest.length > 0 && (
                  <>
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>More jobs</Text>
                    </View>
                    <View style={styles.grid}>{rest.map(renderCard)}</View>
                  </>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Sort */}
      <Modal
        visible={sortOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setSortOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Sort by</Text>
          {SORTS.map((s) => {
            const on = s.id === sort;
            return (
              <Pressable
                key={s.id}
                style={[styles.option, on && styles.optionOn]}
                onPress={() => {
                  setSort(s.id);
                  setSortOpen(false);
                }}
              >
                <Text style={[styles.optionText, on && styles.optionTextOn]}>
                  {s.label}
                </Text>
                {on && <Feather name="check" size={18} color={ORANGE} />}
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </View>
  );
};

export default EmployerJobs;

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
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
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
    tileWide: { width: "48.5%" },
    tileIcon: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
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

    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },

    card: {
      borderRadius: 22,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      overflow: "hidden",
    },
    cardImageBox: { height: 128, backgroundColor: t.w(0.08) },
    cardImage: { width: "100%", height: "100%" },
    cardImageFallback: { alignItems: "center", justifyContent: "center" },
    cardBody: { padding: 12, gap: 4 },
    cardTag: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },
    cardName: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      lineHeight: 19,
      color: t.text,
      minHeight: 38,
    },
    cardAbout: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 17,
      color: t.muted,
    },
    cardAgoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 2,
    },
    cardAgo: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.muted,
    },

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
  });
