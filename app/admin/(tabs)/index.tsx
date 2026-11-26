import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { Avatar, Confirm, Pill, agoOf, whenOf } from "../../../components/admin/ui";
import { useActivity, useAdmin } from "../../../store/admin-store";
import { useUnreadNotificationCount } from "../../../lib/api/queries/notification";
import { useUserStore } from "../../../store/user-store";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "A";

const ACTIVITY_ICON = {
  kyc: "shield",
  property: "home",
  occupied: "home",
  user: "users",
  verified: "check-circle",
} as const;

/* ------------------------------- Screen ------------------------------- */
export default function Overview() {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const users = useAdmin((s) => s.users) ?? [];
  const properties = useAdmin((s) => s.properties) ?? [];
  const inspections = useAdmin((s) => s.inspections) ?? [];
  const verified = useAdmin((s) => s.verified) ?? [];
  const pendingAll = useAdmin((s) => s.pending) ?? [];
  const loading = useAdmin((s) => s.loading);
  const load = useAdmin((s) => s.load);
  const logout = useAdmin((s) => s.logout);
  const activity = useActivity();
  const profile = useUserStore((s) => s.profile);

  const [signOut, setSignOut] = useState(false);

  const pending = pendingAll.filter(Boolean);
  const n = pending.length;
  const unread = useUnreadNotificationCount().data ?? 0;

  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const stats = [
    { icon: "users", value: users.length, label: "Total users", to: "/admin/users" },
    { icon: "home", value: properties.length, label: "Properties", to: "/admin/properties" },
    { icon: "check-circle", value: verified.length, label: "Verified KYC", to: "/admin/kyc" },
    { icon: "shield", value: n, label: "Pending KYC", to: "/admin/kyc", warn: n > 0 },
  ] as const;

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Fixed at the top: greeting, notifications and quick actions */}
        <View style={styles.fixedTop}>
          <View style={styles.header}>
            <View style={styles.profileRow}>
              <Avatar key={profile?.image ?? "none"} name={profile?.fullName || "Admin"} size={48} image={profile?.image ?? undefined} />
              <View style={{ flex: 1 }}>
                <Text style={styles.greeting}>{greeting()}</Text>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>{profile?.fullName?.split(" ")[0] || "Admin"}</Text>
                  <Feather name="check-circle" size={14} color={t.blue} />
                </View>
              </View>
            </View>

            <Pressable style={styles.bellButton} onPress={() => router.push("/admin/notifications" as any)}>
              <Feather name="bell" size={20} color={t.text} />
              {unread > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>{unread > 9 ? "9+" : unread}</Text>
                </View>
              )}
            </Pressable>
          </View>

          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.9 }]}
              onPress={() => router.push("/admin/kyc" as any)}
            >
              <Feather name="shield" size={18} color="#FFFFFF" />
              <Text style={styles.primaryButtonText}>Review KYC requests</Text>
            </Pressable>
            <Pressable style={styles.iconButton} onPress={() => setSignOut(true)} accessibilityLabel="Sign out">
              <Feather name="log-out" size={20} color={t.text} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={ORANGE} />}
        >
          <Text style={styles.date}>{today}</Text>

          {/* Status banner */}
          <View style={styles.banner}>
            <View style={[styles.bannerIcon, { backgroundColor: n ? "rgba(255,133,0,0.18)" : t.greenSoft }]}>
              <Feather name={n ? "clock" : "check"} size={17} color={n ? ORANGE : t.green} />
            </View>
            <Text style={styles.bannerText}>
              {n ? `${n} KYC review${n > 1 ? "s" : ""} waiting` : "Everything’s under control"}{" "}
              <Text style={styles.bannerDim}>{n ? "· Needs your attention" : "· No reviews waiting"}</Text>
            </Text>
            {n > 0 && (
              <Pressable hitSlop={10} onPress={() => router.push("/admin/kyc" as any)}>
                <Text style={styles.link}>Review</Text>
              </Pressable>
            )}
          </View>

          {/* Platform overview */}
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleRow}>
              <Feather name="bar-chart-2" size={16} color={ORANGE} />
              <Text style={styles.sectionTitle}>Platform overview</Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            {stats.map((s) => {
              const warn = "warn" in s && s.warn;
              return (
                <Pressable
                  key={s.label}
                  onPress={() => router.push(s.to as any)}
                  style={[styles.statCard, warn && { borderColor: "rgba(251,191,36,0.4)" }]}
                >
                  <View style={styles.statTopRow}>
                    <View style={[styles.statIcon, warn && { backgroundColor: t.amberSoft }]}>
                      <Feather name={s.icon} size={16} color={warn ? t.amber : ORANGE} />
                    </View>
                    <Feather name="arrow-up-right" size={15} color={t.w(0.4)} />
                  </View>
                  <Text style={styles.statValue}>{s.value}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </Pressable>
              );
            })}
          </View>

                    {/* Inspection requests */}
          <Pressable
            style={[styles.rowCard, { marginTop: -14, marginBottom: 12 }]}
            onPress={() => router.push("/admin/inspections" as any)}
          >
            <View style={styles.activityIcon}>
              <Feather name="calendar" size={16} color={ORANGE} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Inspection requests</Text>
              <Text style={styles.rowSub}>
                {inspections.length} {inspections.length === 1 ? "request" : "requests"} from inspectors
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={t.w(0.4)} />
          </Pressable>

                    {/* Jobs */}
          <Pressable
            style={[styles.rowCard, { marginBottom: 28 }]}
            onPress={() => router.push("/admin/jobs" as any)}
          >
            <View style={styles.activityIcon}>
              <Feather name="briefcase" size={16} color={ORANGE} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Jobs</Text>
              <Text style={styles.rowSub}>Every job posted on the platform</Text>
            </View>
            <Feather name="chevron-right" size={18} color={t.w(0.4)} />
          </Pressable>

          {/* Recent requests */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent requests</Text>
            <Pressable hitSlop={10} onPress={() => router.push("/admin/kyc" as any)}>
              <Text style={styles.link}>View all</Text>
            </Pressable>
          </View>

          <View style={styles.list}>
            {pending.length === 0 && (
              <View style={styles.emptyCard}>
                <Feather name="inbox" size={18} color={t.muted} />
                <Text style={styles.emptyText}>No pending KYC requests.</Text>
              </View>
            )}
            {pending.slice(0, 3).map((k) => (
              <Pressable key={k.id} style={styles.rowCard} onPress={() => router.push("/admin/kyc" as any)}>
                <View style={[styles.rowAvatar]}>
                  <Text style={styles.rowAvatarText}>{initialsOf(k.name ?? "")}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{k.name || "Unnamed"}</Text>
                  <Text style={styles.rowSub}>{whenOf(k.submittedAt)}</Text>
                </View>
                <Pill tone="pending" />
                <Feather name="chevron-right" size={18} color={t.w(0.4)} />
              </Pressable>
            ))}
          </View>

          {/* Recent activity */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable hitSlop={10} onPress={() => router.push("/admin/notifications" as any)}>
              <Text style={styles.link}>See all</Text>
            </Pressable>
          </View>

          <View style={styles.list}>
            {activity.length === 0 && (
              <View style={styles.emptyCard}>
                <Feather name="activity" size={18} color={t.muted} />
                <Text style={styles.emptyText}>Nothing has happened yet.</Text>
              </View>
            )}
            {activity.slice(0, 4).map((a) => (
              <Pressable key={a.id} style={styles.rowCard} onPress={() => router.push(a.href as any)}>
                <View style={styles.activityIcon}>
                  <Feather name={ACTIVITY_ICON[a.kind]} size={16} color={ORANGE} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{a.title}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>{a.body}</Text>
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
  fixedTop: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.06),
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 },
  date: {
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 12,
    color: t.muted,
    marginBottom: 14,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  profileRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  greeting: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  name: { flexShrink: 1, fontFamily: "PlusJakartaSans-Bold", fontSize: 17, color: t.text },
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

  actionRow: { flexDirection: "row", gap: 12 },
  primaryButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  primaryButtonText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: "#FFFFFF" },
  iconButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginBottom: 26,
    borderRadius: 18,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  bannerIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bannerText: { flex: 1, fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: t.text },
  bannerDim: { fontFamily: "PlusJakartaSans-Regular", color: t.muted },
  link: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.accentText },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 17, color: t.text },

  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    marginBottom: 28,
  },
  statCard: {
    width: "48.5%",
    padding: 16,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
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
  statValue: { fontFamily: "PlusJakartaSans-Bold", fontSize: 26, color: t.text },
  statLabel: { marginTop: 2, fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },

  list: { gap: 12, marginBottom: 28 },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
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
  rowAvatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.accentText },
  rowTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
  rowSub: { marginTop: 3, fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
  activityIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  ago: { fontFamily: "PlusJakartaSans-Regular", fontSize: 11, color: t.w(0.4) },
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 18,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  emptyText: { fontFamily: "PlusJakartaSans-Medium", fontSize: 13, color: t.muted },
});