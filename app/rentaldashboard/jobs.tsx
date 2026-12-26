import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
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
import { getErrorMessage } from "../../lib/api/client";
import { useAllJobs, useMyApplications } from "../../lib/api/queries/job";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { firstImage } from "../../lib/image";
import { useUserStore } from "../../store/user-store";

const ORANGE = AUTH.orange;

type FeatherName = keyof typeof Feather.glyphMap;

/* ------------------------------ Helpers ------------------------------ */

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "J";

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

export default function RentalJobs() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const profile = useUserStore((s) => s.profile);
  const name = profile?.fullName?.trim() || "there";
  const avatarUri = firstImage(profile?.image);

  const unreadCount = useUnreadNotificationCount().data ?? 0;
  const dashboard = useUserDashboard();
  const allJobs = useAllJobs();
  const applications = useMyApplications();

  const [query, setQuery] = useState("");
  const [experience, setExperience] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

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
  const appliedCount =
    applications.data?.count ?? applications.data?.data?.length ?? 0;
  const filtering = query.trim().length > 0 || experience !== "All";

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      dashboard.refetch(),
      allJobs.refetch(),
      applications.refetch(),
    ]);
    setRefreshing(false);
  }, [dashboard, allJobs, applications]);

  const shortcuts: {
    id: string;
    icon: FeatherName;
    label: string;
    onPress: () => void;
  }[] = [
    {
      id: "applications",
      icon: "send",
      label: "My applications",
      onPress: () => router.push("/jobs/applications" as Href),
    },
    {
      id: "saved",
      icon: "heart",
      label: "Saved",
      onPress: () => router.navigate("/rentaldashboard/saved" as Href),
    },
    {
      id: "artisans",
      icon: "users",
      label: "Artisans",
      onPress: () => router.navigate("/rentaldashboard/artisans" as Href),
    },
    {
      id: "chats",
      icon: "message-circle",
      label: "Messages",
      onPress: () => router.navigate("/rentaldashboard/chats" as Href),
    },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header: welcome + notification bell */}
        <View style={styles.header}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={20} color={t.text} />
          </Pressable>
          <Pressable
            style={styles.profileRow}
            onPress={() => router.navigate("/rentaldashboard/profile" as Href)}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>{initialsOf(name)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.welcome}>Welcome,</Text>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
            </View>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.bellButton,
              pressed && { opacity: 0.85 },
            ]}
            onPress={() => router.push("/notifications" as Href)}
            accessibilityLabel="Notifications"
          >
            <Feather name="bell" size={20} color={t.text} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>
        </View>

        <ScrollView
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
          {/* Page title */}
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Find your next job</Text>
            <Text style={styles.subtitle}>
              Verified openings from trusted employers
            </Text>
          </View>

          {/* Search */}
          <View style={styles.search}>
            <Feather name="search" size={18} color={t.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search jobs by title or keyword"
              placeholderTextColor={t.w(0.4)}
              selectionColor={ORANGE}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              autoCorrect={false}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={10}>
                <Feather name="x-circle" size={18} color={t.muted} />
              </Pressable>
            )}
          </View>

          {/* Overview */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View
                style={[styles.statIcon, { backgroundColor: t.orangeSoft }]}
              >
                <Feather name="briefcase" size={16} color={t.accentText} />
              </View>
              <Text style={styles.statValue}>
                {loading ? "–" : jobs.length}
              </Text>
              <Text style={styles.statLabel}>Open jobs</Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.statCard,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => router.push("/jobs/applications" as Href)}
            >
              <View style={[styles.statIcon, { backgroundColor: t.greenSoft }]}>
                <Feather name="send" size={16} color={t.green} />
              </View>
              <Text style={styles.statValue}>
                {applications.isLoading ? "–" : appliedCount}
              </Text>
              <Text style={styles.statLabel}>Applications sent</Text>
            </Pressable>
          </View>

          {/* Shortcuts */}
          <View style={styles.shortcuts}>
            {shortcuts.map((s) => (
              <Pressable
                key={s.id}
                style={({ pressed }) => [
                  styles.shortcut,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={s.onPress}
              >
                <View style={styles.shortcutTile}>
                  <Feather name={s.icon} size={20} color={t.accentText} />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={1}>
                  {s.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Filters */}
          {experienceLevels.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              keyboardShouldPersistTaps="handled"
            >
              {experienceLevels.map((level) => {
                const active = level === experience;
                return (
                  <Pressable
                    key={level}
                    onPress={() => setExperience(level)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {level === "All" ? "All jobs" : level}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {/* Job list */}
          <View style={styles.listHeader}>
            <Text style={styles.listTitle}>
              {filtering ? "Results" : "Latest jobs"}
            </Text>
            {!loading && jobs.length > 0 && (
              <Text style={styles.listCount}>
                {visible.length} {visible.length === 1 ? "job" : "jobs"}
              </Text>
            )}
          </View>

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
                <Pressable
                  style={styles.retryButton}
                  onPress={() => {
                    setQuery("");
                    setExperience("All");
                  }}
                >
                  <Text style={styles.retryText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.list}>
              {visible.map((job) => {
                const ago = postedAgo(job.createdAt);
                return (
                  <Pressable
                    key={job._id}
                    style={({ pressed }) => [
                      styles.jobCard,
                      pressed && { opacity: 0.92 },
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: "/jobs/details/[id]" as any,
                        params: { id: job._id },
                      })
                    }
                  >
                    <View style={styles.jobTop}>
                      {job.image ? (
                        <Image
                          source={{ uri: job.image }}
                          style={styles.jobThumb}
                          contentFit="contain"
                        />
                      ) : (
                        <View
                          style={[styles.jobThumb, styles.jobThumbFallback]}
                        >
                          <Feather
                            name="briefcase"
                            size={22}
                            color={t.accentText}
                          />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.jobTitle} numberOfLines={2}>
                          {job.jobTitle}
                        </Text>
                        <View style={styles.metaRow}>
                          <View style={styles.openPill}>
                            <View style={styles.openDot} />
                            <Text style={styles.openText}>Open</Text>
                          </View>
                          {!!ago && <Text style={styles.ago}>{ago}</Text>}
                        </View>
                      </View>
                      <Feather name="chevron-right" size={18} color={t.muted} />
                    </View>

                    {!!job.aboutJob && (
                      <Text style={styles.jobAbout} numberOfLines={2}>
                        {job.aboutJob}
                      </Text>
                    )}

                    <View style={styles.jobFooter}>
                      {!!job.experience && (
                        <View style={styles.expPill}>
                          <Feather name="clock" size={12} color={ORANGE} />
                          <Text style={styles.expText} numberOfLines={1}>
                            {job.experience}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.viewText}>View details</Text>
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
    profileRow: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    avatar: { width: 48, height: 48, borderRadius: 24 },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.2)",
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.4)",
    },
    avatarText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.accentText,
    },
    welcome: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    name: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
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
    bellBadgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 9,
      color: "#FFFFFF",
    },

    scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32 },

    /* title + search */
    titleBlock: { marginBottom: 16 },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 24, color: t.text },
    subtitle: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      height: 52,
      paddingHorizontal: 16,
      borderRadius: 18,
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

    /* overview */
    statsRow: { flexDirection: "row", gap: 12, marginTop: 16 },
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

    /* shortcuts */
    shortcuts: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: 20,
      marginBottom: 22,
    },
    shortcut: { width: "23%", alignItems: "center", gap: 8 },
    shortcutTile: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.25)",
    },
    shortcutLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11.5,
      color: t.textSoft,
    },

    /* filters */
    chips: { gap: 10, paddingBottom: 6, paddingRight: 20 },
    chip: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    chipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
    chipText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12.5,
      color: t.textSoft,
    },
    chipTextActive: { color: "#FFFFFF" },

    /* list */
    listHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 16,
      marginBottom: 14,
    },
    listTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
    },
    listCount: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.muted,
    },
    list: { gap: 14 },
    jobCard: {
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    jobTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    jobThumb: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: t.fill,
    },
    jobThumbFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    jobTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      lineHeight: 22,
      color: t.text,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 6,
    },
    openPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: 10,
      backgroundColor: t.greenSoft,
    },
    openDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.green },
    openText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.green,
    },
    ago: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },
    jobAbout: {
      marginTop: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 19,
      color: t.w(0.75),
    },
    jobFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      marginTop: 14,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: t.divider,
    },
    expPill: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 5,
      borderRadius: 12,
      backgroundColor: t.orangeSoft,
    },
    expText: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11.5,
      color: t.accentText,
    },
    viewText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: ORANGE,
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
