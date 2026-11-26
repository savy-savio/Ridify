import { Feather } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { ReactNode, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import ChangePasswordSheet from "../../components/sheets/change-password-sheet";
import DeleteAccountSheet from "../../components/sheets/delete-account-sheet";
import LoggedInDevicesSheet from "../../components/sheets/logged-in-devices-sheet";
import { deleteAccount } from "../../lib/account-api";
import { useAuthStore } from "../../store/auth-store";
import { useOnboardingStore } from "../../store/onboarding-store";
import { useChats } from "../context/chatcontext";
import { useListings } from "../context/listingscontext";
import { useProfile } from "../context/profilecontext";
import { useRole } from "../context/rolecontext";
import { useSettings } from "../context/settingscontext";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

// ---------- reusable pieces ----------

const SectionLabel = ({ children }: { children: string }) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <Text style={styles.sectionLabel}>{children}</Text>
)
};

interface RowProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  last?: boolean;
  danger?: boolean;
}

const Row = ({ icon, title, subtitle, onPress, last, danger }: RowProps) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <Pressable
    style={({ pressed }) => [
      styles.row,
      last && styles.rowLast,
      pressed && { opacity: 0.8 },
    ]}
    onPress={onPress}
  >
    <View style={[styles.iconCircle, danger && styles.iconCircleDanger]}>
      {icon}
    </View>
    <View style={styles.rowText}>
      <Text style={[styles.rowTitle, danger && styles.rowTitleDanger]}>
        {title}
      </Text>
      {!!subtitle && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
    </View>
    <Feather
      name="chevron-right"
      size={18}
      color={danger ? t.red : t.w(0.45)}
    />
  </Pressable>
)
};

// ---------- screen ----------

const SecurityScreen = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { clearListings } = useListings();
  const { clearConversations } = useChats();
  const { resetProfile } = useProfile();
  const { resetSettings } = useSettings();
  const { setRole } = useRole();
  const logout = useAuthStore((s) => s.signOut);
  const { show: showDialog, dialog } = useAppDialog();

  const [sheet, setSheet] = useState<"password" | "devices" | "delete" | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const closeSheet = () => setSheet(null);

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();

      // Wipe everything stored for this account on the phone
      clearListings();
      clearConversations();
      resetProfile();
      resetSettings();
      setRole(null);
      logout();
      useOnboardingStore.getState().reset();

      // Give the providers a moment to save their reset values, then remove the
      // saved keys. ("hasSeenOnboarding" is kept: it belongs to the app, not the account.)
      await new Promise((resolve) => setTimeout(resolve, 300));
      const keys = await AsyncStorage.getAllKeys();
      const accountKeys = keys.filter(
        (key) => key.startsWith("ridify.") || key === "accessToken",
      );
      if (accountKeys.length > 0) {
        await AsyncStorage.multiRemove(accountKeys);
      }

      setSheet(null);
      if (router.canDismiss()) router.dismissAll();
      router.replace("/login");
    } catch {
      showDialog({
        variant: "error",
        title: "Could not delete your account",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    showDialog({
      variant: "warning",
      title: "Log out?",
      message: "You will need to sign in again to use Ridify.",
      primaryLabel: "Log out",
      primaryDestructive: true,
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
      secondaryLabel: "Cancel",
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.circleButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Security & privacy</Text>
            <Text style={styles.headerSubtitle}>Keep your account safe</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <SectionLabel>SIGN-IN</SectionLabel>
          <View style={styles.card}>
            <Row
              icon={<Feather name="lock" size={17} color={ORANGE} />}
              title="Change password"
              subtitle="Update your sign-in password"
              onPress={() => setSheet("password")}
            />
            <Row
              icon={<Feather name="monitor" size={17} color={ORANGE} />}
              title="Logged-in devices"
              subtitle="See where you’re signed in"
              onPress={() => setSheet("devices")}
              last
            />
          </View>

          <SectionLabel>ACCOUNT</SectionLabel>
          <View style={styles.card}>
            <Row
              icon={<Feather name="log-out" size={17} color={ORANGE} />}
              title="Log out"
              subtitle="Sign out of this device"
              onPress={handleLogout}
            />
            <Row
              icon={<Feather name="trash-2" size={17} color={t.red} />}
              title="Delete account"
              subtitle="Permanently remove your data"
              onPress={() => setSheet("delete")}
              danger
              last
            />
          </View>
        </ScrollView>

        <ChangePasswordSheet visible={sheet === "password"} onClose={closeSheet} />
        <LoggedInDevicesSheet visible={sheet === "devices"} onClose={closeSheet} />
        <DeleteAccountSheet
          visible={sheet === "delete"}
          onClose={closeSheet}
          onConfirm={handleDeleteAccount}
          deleting={deleting}
        />
      </SafeAreaView>

      {dialog}
    </View>
  );
};

export default SecurityScreen;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  container: { flex: 1, backgroundColor: t.bg },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    justifyContent: "center",
    alignItems: "center",
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 18, fontFamily: "PlusJakartaSans-Bold", color: t.text },
  headerSubtitle: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
    marginTop: 1,
  },

  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  sectionLabel: {
    marginBottom: 10,
    marginLeft: 4,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    letterSpacing: 1.5,
    color: t.w(0.5),
  },
  card: {
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
    overflow: "hidden",
    marginBottom: 26,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  rowLast: { borderBottomWidth: 0 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,133,0,0.14)",
    justifyContent: "center",
    alignItems: "center",
  },
  iconCircleDanger: { backgroundColor: t.redSoft },
  rowText: { flex: 1 },
  rowTitle: {
    fontSize: 15,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: t.text,
  },
  rowTitleDanger: { color: t.red },
  rowSubtitle: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
    marginTop: 2,
  },
});