import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "../../../components/admin/ui";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { useAdminAllKyc } from "../../../lib/api/queries/adminRental";
import { useUnreadNotificationCount } from "../../../lib/api/queries/notification";
import { useAdmin } from "../../../store/admin-store";
import { useUserStore } from "../../../store/user-store";
import { useSettings } from "../../context/settingscontext";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

interface MenuItem {
  id: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  route: string;
}

const MANAGE_ITEMS: MenuItem[] = [
  { id: "kyc", label: "KYC management", icon: "shield", route: "/admin/kyc" },
  { id: "users", label: "Users", icon: "users", route: "/admin/users" },
  {
    id: "properties",
    label: "Properties",
    icon: "home",
    route: "/admin/properties",
  },
];

/* ------------------------------- Screen ------------------------------- */
export default function AdminProfile() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const users = useAdmin((s) => s.users) ?? [];
  const properties = useAdmin((s) => s.properties) ?? [];
  const pending = useAdmin((s) => s.pending) ?? [];
  const loading = useAdmin((s) => s.loading);
  const load = useAdmin((s) => s.load);
  const logout = useAdmin((s) => s.logout);
  const profile = useUserStore((s) => s.profile);
  const email = profile?.email;
  const fullName = profile?.fullName || "Administrator";
  const image = profile?.image ?? undefined;
  const { settings, updateSettings } = useSettings();

  // pop-up used for the log out question (replaces the old Confirm)
  const { show: showDialog, dialog } = useAppDialog();

  const handleLogout = () => {
    showDialog({
      variant: "warning",
      title: "Log out?",
      message: "You will need to sign in again to manage Ridify.",
      primaryLabel: "Log out",
      primaryDestructive: true,
      // async: the button shows a spinner until logout finishes,
      // and an error dialog appears if it fails
      onPrimary: async () => {
        await logout();
      },
      errorTitle: "Could not log out",
      secondaryLabel: "Cancel",
    });
  };

  const unread = useUnreadNotificationCount().data ?? 0;

  const rentalWaiting = (useAdminAllKyc().data ?? []).filter(
    (k) => !k.kycVerified,
  ).length;

  const stats = [
    { label: "Users", value: users.length },
    { label: "Properties", value: properties.length },
    { label: "Pending KYC", value: pending.length + rentalWaiting },
  ];

  const row = (
    item: MenuItem,
    index: number,
    total: number,
    badge?: number,
  ) => (
    <Pressable
      key={item.id}
      style={({ pressed }) => [
        styles.listRow,
        index === total - 1 && styles.listRowLast,
        pressed && { opacity: 0.8 },
      ]}
      onPress={() => router.navigate(item.route as any)}
    >
      <View style={styles.listIconCircle}>
        <Feather name={item.icon} size={17} color={ORANGE} />
      </View>
      <Text style={styles.listLabel}>{item.label}</Text>
      {!!badge && badge > 0 ? (
        <View style={styles.countPill}>
          <Text style={styles.countPillText}>{badge}</Text>
        </View>
      ) : (
        <Feather name="chevron-right" size={18} color={t.w(0.45)} />
      )}
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={load}
              tintColor={ORANGE}
            />
          }
        >
          {/* Hero */}
          <LinearGradient
            colors={t.isDark ? ["#001D40", "#1C2435"] : ["#FFFFFF", "#FFF1E0"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.hero}
          >
            <View style={styles.heroTop}>
              <Text style={styles.title}>My profile</Text>
              <Pressable
                onPress={() =>
                  router.navigate("/admin/personal-information" as any)
                }
                accessibilityLabel="Edit profile"
                style={styles.editBtn}
              >
                <Feather name="edit-2" size={16} color={ORANGE} />
              </Pressable>
            </View>
            <View style={styles.profileRow}>
              <Avatar
                key={image ?? "none"}
                name={fullName}
                size={80}
                image={image}
              />
              <View style={styles.profileInfo}>
                <Text style={styles.name} numberOfLines={1}>
                  {fullName}
                </Text>
                <Text style={styles.contactText} numberOfLines={1}>
                  {email}
                </Text>
                <View style={styles.rolePill}>
                  <Feather name="shield" size={11} color={ORANGE} />
                  <Text style={styles.rolePillText}>Admin</Text>
                </View>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.statCards}>
            {stats.map((st) => (
              <View key={st.label} style={styles.statCard}>
                <Text style={styles.statValue}>{st.value}</Text>
                <Text style={styles.statLabel}>{st.label}</Text>
              </View>
            ))}
          </View>

          {/* Status card */}
          <View style={styles.statusCard}>
            <View
              style={[
                styles.statusIcon,
                {
                  backgroundColor: pending.length
                    ? "rgba(255,133,0,0.18)"
                    : t.greenSoft,
                },
              ]}
            >
              <Feather
                name={pending.length ? "clock" : "check"}
                size={20}
                color={pending.length ? ORANGE : t.green}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.statusTitle}>
                {pending.length
                  ? `${pending.length} KYC review${pending.length > 1 ? "s" : ""} waiting`
                  : "Everything’s under control"}
              </Text>
              <Text style={styles.statusText}>
                {pending.length
                  ? "Review new submissions to keep listings trusted."
                  : "No reviews are waiting right now."}
              </Text>
            </View>
            {pending.length > 0 && (
              <Pressable
                style={({ pressed }) => [
                  styles.statusButton,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => router.navigate("/admin/kyc" as any)}
              >
                <Text style={styles.statusButtonText}>Review</Text>
              </Pressable>
            )}
          </View>

          {/* Manage */}
          <Text style={styles.sectionLabel}>MANAGE</Text>
          <View style={styles.listCard}>
            {MANAGE_ITEMS.map((item, i) =>
              row(
                item,
                i,
                MANAGE_ITEMS.length,
                item.id === "kyc" ? pending.length : undefined,
              ),
            )}
          </View>

          {/* Account */}
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <View style={styles.listCard}>
            {row(
              {
                id: "personal",
                label: "Personal information",
                icon: "user",
                route: "/admin/personal-information",
              },
              0,
              3,
            )}
            {row(
              {
                id: "notifications",
                label: "Notifications",
                icon: "bell",
                route: "/admin/notifications",
              },
              1,
              3,
              unread,
            )}
            <View style={[styles.listRow, styles.listRowLast]}>
              <View style={styles.listIconCircle}>
                <Feather
                  name={settings.darkMode ? "moon" : "sun"}
                  size={17}
                  color={ORANGE}
                />
              </View>
              <Text style={styles.listLabel}>Dark mode</Text>
              <Switch
                value={settings.darkMode}
                onValueChange={(v) => updateSettings({ darkMode: v })}
                trackColor={{ false: t.w(0.18), true: ORANGE }}
                thumbColor="#FFFFFF"
                ios_backgroundColor={t.w(0.18)}
              />
            </View>
          </View>

          {/* Log out */}
          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleLogout}
          >
            <Feather name="log-out" size={18} color={t.red} />
            <Text style={styles.logoutText}>Log out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>

      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    scrollContent: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 32 },

    hero: { borderRadius: 24, padding: 18, marginBottom: 12 },
    heroTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    editBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.08),
    },
    statCards: { flexDirection: "row", gap: 10, marginBottom: 14 },
    statCard: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 14,
      borderRadius: 18,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 28, color: t.text },
    subtitle: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.muted,
    },

    profileCard: {
      padding: 18,
      borderRadius: 24,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      marginBottom: 14,
    },
    profileRow: { flexDirection: "row", alignItems: "center", gap: 16 },
    profileInfo: { flex: 1 },
    nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    name: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 19,
      color: t.text,
    },
    contactText: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    rolePill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
      backgroundColor: "rgba(255,133,0,0.16)",
    },
    rolePillText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },

    statsRow: {
      flexDirection: "row",
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: t.w(0.07),
    },
    statItem: { flex: 1, alignItems: "center" },
    statDivider: { borderLeftWidth: 1, borderLeftColor: t.w(0.07) },
    statValue: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 20,
      color: t.text,
    },
    statLabel: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },

    statusCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      marginBottom: 26,
    },
    statusIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
    },
    statusTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    statusText: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.muted,
    },
    statusButton: {
      paddingHorizontal: 16,
      paddingVertical: 9,
      borderRadius: 14,
      backgroundColor: ORANGE,
    },
    statusButtonText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: "#FFFFFF",
    },

    sectionLabel: {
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
      marginBottom: 26,
    },
    listRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 16,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.07),
    },
    listRowLast: { borderBottomWidth: 0 },
    listIconCircle: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    listLabel: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 15,
      color: t.text,
    },
    countPill: {
      minWidth: 24,
      height: 22,
      paddingHorizontal: 8,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    countPillText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: "#FFFFFF",
    },

    logoutButton: {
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
