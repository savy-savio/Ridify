import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { InspectionStatusPill } from "../../components/inspection/inspection-ui";
import { asClient } from "../../lib/api/artisan";
import { formatInspectionDate } from "../../lib/api/inspection";
import {
  useArtisanApplications,
  useArtisanVerification,
} from "../../lib/api/queries/artisan";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { ARTISAN_CATEGORIES } from "../../lib/artisan-categories";
import { firstImage } from "../../lib/image";
import { useUserStore } from "../../store/user-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;
const REQUEST_PREVIEW = 3; // service requests shown before "See all"
const JOB_PREVIEW = 4; // latest jobs shown before "See more"
const HOME_PREVIEW = 4; // homes shown before "See more"
const ARTISAN_PREVIEW = 4; // artisan services shown before "See more"

type FeatherName = keyof typeof Feather.glyphMap;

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
    .join("") || "A";

const naira = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? `₦${n.toLocaleString("en-NG")}` : "Price on request";
};

interface QuickAction {
  id: string;
  icon: FeatherName;
  label: string;
  onPress: () => void;
}

/* ------------------------------- Screen ------------------------------- */

export default function ArtisanDashboardHome() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const profile = useUserStore((s) => s.profile);
  const name = profile?.fullName?.trim() || "Artisan";
  const avatarUri = firstImage(profile?.image);

  const { status: kyc, refetch: refetchKyc } = useArtisanVerification();
  const requests = useArtisanApplications();
  const unread = useUnreadNotificationCount();
  const dashboard = useUserDashboard();

  const unreadCount = unread.data ?? 0;
  const allRequests = requests.data ?? [];
  const pendingCount = allRequests.filter(
    (r) => String(r.status ?? "pending").toLowerCase() === "pending",
  ).length;
  const acceptedCount = allRequests.filter(
    (r) => String(r.status ?? "").toLowerCase() === "accepted",
  ).length;
  const recentRequests = allRequests.slice(0, REQUEST_PREVIEW);

  // the 4 latest open jobs; the Jobs tab has the full list
  const jobs = (dashboard.data?.jobs ?? [])
    .filter((j) => (j.status ?? "open") === "open" && !(j as any).isDeleted)
    .slice(0, JOB_PREVIEW);

  // 4 homes and 4 artisan services; the Homes tab and the Artisans page have the full lists
  const homes = (dashboard.data?.homes ?? [])
    .filter(
      (p) =>
        !p.archive && String(p.status ?? "available").toLowerCase() !== "unavailable",
    )
    .slice(0, HOME_PREVIEW);
  const services = (dashboard.data?.artisans ?? []).slice(0, ARTISAN_PREVIEW);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      requests.refetch(),
      refetchKyc(),
      unread.refetch(),
      dashboard.refetch(),
    ]);
    setRefreshing(false);
  }, [requests, refetchKyc, unread, dashboard]);

  // The server only lets a verified artisan upload a service
  const uploadService = () => {
    if (kyc === "verified") {
      router.push("/upload-service" as Href);
      return;
    }
    if (kyc === "loading") {
      Alert.alert("One moment", "We are checking your verification. Please try again shortly.");
    } else if (kyc === "error") {
      Alert.alert("Could not check your verification", "Please check your connection and try again.");
    } else if (kyc === "review") {
      Alert.alert(
        "Verification in review",
        "You can upload a service once your artisan verification is approved. This usually takes 24–48 hours.",
      );
    } else {
      Alert.alert("Verify your account first", "Complete artisan verification to upload a service.", [
        { text: "Not now", style: "cancel" },
        { text: "Get verified", onPress: () => router.push("/artisan/personal-information" as Href) },
      ]);
    }
  };

  const ACTIONS: QuickAction[] = [
    { id: "upload", icon: "upload", label: "Upload service", onPress: uploadService },
    {
      id: "requests",
      icon: "inbox",
      label: "Requests",
      onPress: () => router.push("/artisan-requests" as Href),
    },
    {
      id: "jobs",
      icon: "briefcase",
      label: "Find jobs",
      onPress: () => router.navigate("/artisandashboard/jobs" as Href),
    },
    {
      id: "chats",
      icon: "message-circle",
      label: "Messages",
      onPress: () => router.navigate("/artisandashboard/chats" as Href),
    },
  ];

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
      <Text style={styles.statValue}>{requests.isLoading ? "–" : value}</Text>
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
            onPress={() => router.navigate("/artisandashboard/profile" as Href)}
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
                if (kyc === "none") router.push("/artisan/personal-information" as Href);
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
                  {kyc === "review" ? "Verification in review" : "Get verified to start earning"}
                </Text>
                <Text style={styles.bannerSub}>
                  {kyc === "review"
                    ? "We are checking your details. This usually takes 24–48 hours."
                    : "Complete artisan verification so you can upload your services."}
                </Text>
              </View>
              {kyc === "none" && <Feather name="chevron-right" size={18} color={t.muted} />}
            </Pressable>
          )}

          {/* Overview */}
          <SectionHeader title="Overview" />
          <View style={styles.statsRow}>
            <StatCard
              icon="inbox"
              label="New requests"
              value={pendingCount}
              tint={t.accentText}
              soft={t.orangeSoft}
            />
            <StatCard
              icon="check-circle"
              label="Accepted"
              value={acceptedCount}
              tint={t.green}
              soft={t.greenSoft}
            />
            <StatCard
              icon="layers"
              label="All requests"
              value={allRequests.length}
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

          {/* Recent service requests */}
          <SectionHeader
            title="Recent requests"
            onSeeAll={allRequests.length > 0 ? () => router.push("/artisan-requests" as Href) : undefined}
          />
          {requests.isLoading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 20 }} />
          ) : requests.isError ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>We couldn’t load your requests.</Text>
              <Pressable onPress={() => requests.refetch()} hitSlop={8}>
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
            </View>
          ) : recentRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Feather name="inbox" size={22} color={t.muted} />
              <Text style={styles.emptyTitle}>No requests yet</Text>
              <Text style={styles.emptyText}>
                When a client asks to hire you, the request will show up here.
              </Text>
            </View>
          ) : (
            <View style={styles.listCard}>
              {recentRequests.map((r, i) => {
                const client = asClient(r.userId);
                const clientName = client?.fullName || "A client";
                return (
                  <Pressable
                    key={r._id}
                    style={({ pressed }) => [
                      styles.listRow,
                      i < recentRequests.length - 1 && styles.listRowDivider,
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: "/artisan-requests/[id]",
                        params: { id: r._id },
                      } as Href)
                    }
                  >
                    <View style={styles.clientAvatar}>
                      <Text style={styles.clientAvatarText}>{initialsOf(clientName)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {clientName}
                      </Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {formatInspectionDate(r.preferredDate)} · {r.preferredTime}
                      </Text>
                    </View>
                    <InspectionStatusPill status={r.status} />
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Browse by category */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader title="Find artisans by category" />
          </View>
          <View style={styles.jobGrid}>
            {ARTISAN_CATEGORIES.map((c) => (
              <Pressable
                key={c.id}
                style={styles.jobItem}
                onPress={() => router.push(`/jobs/category/${c.id}` as Href)}
              >
                <View
                  style={[
                    styles.jobTile,
                    {
                      backgroundColor: `${t.tone(c.color)}26`,
                      borderColor: `${t.tone(c.color)}40`,
                    },
                  ]}
                >
                  <MaterialCommunityIcons name={c.icon} size={28} color={t.tone(c.color)} />
                </View>
                <Text style={styles.jobLabel} numberOfLines={1}>
                  {c.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Homes: 4, then See more */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="Homes"
              onSeeAll={() => router.navigate("/artisandashboard/homes" as Href)}
            />
          </View>
          {dashboard.isLoading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 20 }} />
          ) : homes.length === 0 ? (
            <Text style={styles.emptyLine}>No homes to show yet.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
            >
              {homes.map((p) => {
                const image = firstImage(p.gallery);
                return (
                  <Pressable
                    key={p._id}
                    style={({ pressed }) => [styles.hCard, pressed && { opacity: 0.92 }]}
                    onPress={() =>
                      router.push({ pathname: "/property/[id]", params: { id: p._id } })
                    }
                  >
                    {image ? (
                      <Image source={{ uri: image }} style={styles.hImage} contentFit="cover" />
                    ) : (
                      <View style={[styles.hImage, styles.hPlaceholder]}>
                        <Feather name="home" size={26} color={t.muted} />
                      </View>
                    )}
                    <View style={styles.hBody}>
                      <Text style={styles.hTitle} numberOfLines={1}>
                        {p.title}
                      </Text>
                      <Text style={styles.hPlace} numberOfLines={1}>
                        {[p.city, p.state].filter(Boolean).join(", ")}
                      </Text>
                      <Text style={styles.hPrice}>{naira(p.rent)}</Text>
                    </View>
                  </Pressable>
                );
              })}
              <Pressable
                style={({ pressed }) => [styles.seeMoreCard, pressed && { opacity: 0.9 }]}
                onPress={() => router.navigate("/artisandashboard/homes" as Href)}
              >
                <View style={styles.seeMoreCircle}>
                  <Feather name="arrow-right" size={18} color={ORANGE} />
                </View>
                <Text style={styles.seeMoreText}>See more</Text>
              </Pressable>
            </ScrollView>
          )}

          {/* Artisans: 4, then See more */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="Artisans"
              onSeeAll={() => router.push("/jobs/artisans" as Href)}
            />
          </View>
          {dashboard.isLoading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 20 }} />
          ) : services.length === 0 ? (
            <Text style={styles.emptyLine}>No artisan services to show yet.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
            >
              {services.map((sv) => {
                const image = firstImage(sv.photos);
                return (
                  <Pressable
                    key={sv._id}
                    style={({ pressed }) => [styles.hCard, pressed && { opacity: 0.92 }]}
                    onPress={() =>
                      router.push({
                        pathname: "/jobs/service/[id]" as any,
                        params: { id: sv._id },
                      })
                    }
                  >
                    {image ? (
                      <Image source={{ uri: image }} style={styles.hImage} contentFit="cover" />
                    ) : (
                      <View style={[styles.hImage, styles.hPlaceholder]}>
                        <Feather name="tool" size={26} color={t.muted} />
                      </View>
                    )}
                    <View style={styles.hBody}>
                      <Text style={styles.hTitle} numberOfLines={1}>
                        {sv.service}
                      </Text>
                      <Text style={styles.hPlace} numberOfLines={1}>
                        {[sv.category, sv.cityState].filter(Boolean).join(" · ")}
                      </Text>
                      <Text style={styles.hPrice}>
                        {naira(sv.rate)}
                        {sv.rateType ? ` / ${String(sv.rateType).toLowerCase()}` : ""}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
              <Pressable
                style={({ pressed }) => [styles.seeMoreCard, pressed && { opacity: 0.9 }]}
                onPress={() => router.push("/jobs/artisans" as Href)}
              >
                <View style={styles.seeMoreCircle}>
                  <Feather name="arrow-right" size={18} color={ORANGE} />
                </View>
                <Text style={styles.seeMoreText}>See more</Text>
              </Pressable>
            </ScrollView>
          )}
          {/* Latest jobs: 4, then See more */}
          <View style={{ marginTop: 26 }}>
            <SectionHeader
              title="Latest jobs"
              onSeeAll={() => router.navigate("/artisandashboard/jobs" as Href)}
            />
          </View>
          {dashboard.isLoading ? (
            <ActivityIndicator color={ORANGE} style={{ marginVertical: 20 }} />
          ) : jobs.length === 0 ? (
            <Text style={styles.emptyLine}>No jobs to show yet.</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hList}
            >
              {jobs.map((job) => (
                <Pressable
                  key={job._id}
                  style={({ pressed }) => [styles.hCard, pressed && { opacity: 0.92 }]}
                  onPress={() =>
                    router.push({
                      pathname: "/jobs/details/[id]" as any,
                      params: { id: job._id },
                    })
                  }
                >
                  {job.image ? (
                    <Image source={{ uri: job.image }} style={styles.hImage} contentFit="cover" />
                  ) : (
                    <View style={[styles.hImage, styles.hPlaceholder]}>
                      <Feather name="briefcase" size={26} color={t.muted} />
                    </View>
                  )}
                  <View style={styles.hBody}>
                    <Text style={styles.hTitle} numberOfLines={1}>
                      {job.jobTitle}
                    </Text>
                    <Text style={styles.hPlace} numberOfLines={2}>
                      {job.aboutJob}
                    </Text>
                    {!!job.experience && (
                      <View style={styles.pill}>
                        <Feather name="clock" size={11} color={ORANGE} />
                        <Text style={styles.pillText} numberOfLines={1}>
                          {job.experience}
                        </Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              ))}
              <Pressable
                style={({ pressed }) => [styles.seeMoreCard, pressed && { opacity: 0.9 }]}
                onPress={() => router.navigate("/artisandashboard/jobs" as Href)}
              >
                <View style={styles.seeMoreCircle}>
                  <Feather name="arrow-right" size={18} color={ORANGE} />
                </View>
                <Text style={styles.seeMoreText}>See more</Text>
              </Pressable>
            </ScrollView>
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
    name: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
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
      marginBottom: 22,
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
    actionLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11.5,
      color: t.textSoft,
    },

    /* lists (requests) */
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
    clientAvatar: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.fill,
    },
    clientAvatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },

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
    emptyLine: {
      marginHorizontal: 20,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },

    /* horizontal homes / artisans lists */
    hList: { paddingHorizontal: 20, gap: 14 },
    hCard: {
      width: 220,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    hImage: { width: "100%", height: 130 },
    hPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: t.w(0.06) },
    hBody: { padding: 12, gap: 2 },
    hTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    hPlace: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
    hPrice: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: ORANGE,
    },
    pill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: t.orangeSoft,
    },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: t.accentText },
    seeMoreCard: {
      width: 110,
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    seeMoreCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    seeMoreText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: ORANGE },

    /* categories */
    jobGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 18,
      marginHorizontal: 20,
    },
    jobItem: { width: "23%", alignItems: "center", gap: 8 },
    jobTile: {
      width: 62,
      height: 62,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
    jobLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.w(0.85),
    },
  });