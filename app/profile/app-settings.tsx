import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Paths } from "expo-file-system";
import * as Location from "expo-location";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ReactNode, useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import CurrencySheet from "../../components/sheets/currency-sheet";
import LanguageSheet from "../../components/sheets/language-sheet";
import type { SheetOption } from "../../components/sheets/option-sheet";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useSettings } from "../context/settingscontext";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

const labelFor = (options: SheetOption[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value;

// ---------- cache ----------

// Deletes temporary files but keeps the photos people picked or took
// (they live in the "ImagePicker" cache folder).
const clearAppCache = async () => {
  for (const item of Paths.cache.list()) {
    if (item.name === "ImagePicker") continue;
    try {
      item.delete();
    } catch {
      // skip anything that can't be deleted
    }
  }
};

// ---------- reusable pieces ----------

const SectionLabel = ({ children }: { children: string }) => {
  const styles = useThemedStyles(makeStyles);
  return <Text style={styles.sectionLabel}>{children}</Text>;
};

interface RowProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  last?: boolean;
  // switch row
  switchValue?: boolean;
  onSwitchChange?: (value: boolean) => void;
  switchDisabled?: boolean;
  // chevron row
  onPress?: () => void;
}

const Row = ({
  icon,
  title,
  subtitle,
  last,
  switchValue,
  onSwitchChange,
  switchDisabled,
  onPress,
}: RowProps) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isSwitch = onSwitchChange !== undefined;

  const content = (
    <>
      <View style={styles.iconCircle}>{icon}</View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.rowSubtitle}>{subtitle}</Text>}
      </View>
      {isSwitch ? (
        <Switch
          value={!!switchValue}
          onValueChange={onSwitchChange}
          disabled={switchDisabled}
          trackColor={{ false: t.w(0.18), true: ORANGE }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={t.w(0.18)}
          style={switchDisabled ? styles.switchDisabled : undefined}
        />
      ) : (
        <Feather name="chevron-right" size={18} color={t.w(0.45)} />
      )}
    </>
  );

  if (isSwitch) {
    return <View style={[styles.row, last && styles.rowLast]}>{content}</View>;
  }

  return (
    <Pressable
      style={({ pressed }) => [
        styles.row,
        last && styles.rowLast,
        pressed && { opacity: 0.8 },
      ]}
      onPress={onPress}
    >
      {content}
    </Pressable>
  );
};

// ---------- screen ----------

const AppSettingsScreen = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { settings, updateSettings } = useSettings();
  const [picker, setPicker] = useState<"language" | "currency" | null>(null);
  const [clearing, setClearing] = useState(false);
  const { show: showDialog, dialog } = useAppDialog();

  // Keep the location switch in line with the real phone permission
  useEffect(() => {
    if (!settings.useLocation) return;
    Location.getForegroundPermissionsAsync()
      .then(({ granted }) => {
        if (!granted) updateSettings({ useLocation: false });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLocationToggle = async (next: boolean) => {
    if (!next) {
      updateSettings({ useLocation: false });
      return;
    }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        updateSettings({ useLocation: true });
      } else {
        updateSettings({ useLocation: false });
        showDialog({
          variant: "warning",
          title: "Location is off",
          message:
            "Allow location access in your phone settings to see homes and jobs near you.",
          primaryLabel: "Open settings",
          onPrimary: () => {
            Linking.openSettings();
          },
          secondaryLabel: "Not now",
        });
      }
    } catch {
      showDialog({
        variant: "error",
        title: "Could not turn on location",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  // Runs after the "Clear cache?" pop-up has closed, then shows the result in a new pop-up
  const runClearCache = async () => {
    setClearing(true);
    try {
      await clearAppCache();
      showDialog({
        variant: "success",
        title: "Cache cleared",
        message: "Temporary files have been removed.",
        primaryLabel: "OK",
      });
    } catch {
      showDialog({
        variant: "error",
        title: "Could not clear cache",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    } finally {
      setClearing(false);
    }
  };

  const handleClearCache = () => {
    showDialog({
      variant: "warning",
      title: "Clear cache?",
      message:
        "This removes temporary files. Your listings, chats and photos you added are kept.",
      primaryLabel: "Clear",
      // not returned on purpose, so this pop-up closes first and the result shows in a new one
      onPrimary: () => {
        runClearCache();
      },
      secondaryLabel: "Cancel",
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.circleButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>App settings</Text>
            <Text style={styles.headerSubtitle}>
              Personalise your experience
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Notifications */}
          {/* <SectionLabel>NOTIFICATIONS</SectionLabel>
          <View style={styles.card}>
            <Row
              icon={<Feather name="bell" size={17} color={ORANGE} />}
              title="Push notifications"
              switchValue={settings.pushNotifications}
              onSwitchChange={(v) => updateSettings({ pushNotifications: v })}
            />
            <Row
              icon={<Feather name="mail" size={17} color={ORANGE} />}
              title="Email updates"
              switchValue={settings.emailUpdates}
              onSwitchChange={(v) => updateSettings({ emailUpdates: v })}
            />
            <Row
              icon={<Feather name="message-square" size={17} color={ORANGE} />}
              title="Chat alerts"
              switchValue={settings.chatAlerts}
              onSwitchChange={(v) => updateSettings({ chatAlerts: v })}
            />
            <Row
              icon={<Ionicons name="sparkles-outline" size={18} color={ORANGE} />}
              title="Offers & promotions"
              switchValue={settings.offers}
              onSwitchChange={(v) => updateSettings({ offers: v })}
              last
            />
          </View> */}

          {/* Display & region */}
          <SectionLabel>DISPLAY</SectionLabel>
          <View style={styles.card}>
            {/* <Row
              icon={<Feather name="globe" size={17} color={ORANGE} />}
              title="Language"
              subtitle={labelFor(LANGUAGE_OPTIONS, settings.language)}
              onPress={() => setPicker("language")}
            />
            <Row
              icon={<Ionicons name="cash-outline" size={18} color={ORANGE} />}
              title="Currency"
              subtitle={labelFor(CURRENCY_OPTIONS, settings.currency)}
              onPress={() => setPicker("currency")}
            /> */}
            <Row
              icon={
                <Feather
                  name={settings.darkMode ? "moon" : "sun"}
                  size={17}
                  color={ORANGE}
                />
              }
              title="Dark mode"
              subtitle={
                settings.darkMode
                  ? "On: easy on the eyes at night"
                  : "Off: light appearance"
              }
              switchValue={settings.darkMode}
              onSwitchChange={(v) => updateSettings({ darkMode: v })}
              last
            />
          </View>

          {/* Data */}
          {/* <SectionLabel>DATA</SectionLabel>
          <View style={styles.card}>
            <Row
              icon={<Feather name="map-pin" size={17} color={ORANGE} />}
              title="Use my location"
              subtitle="Show homes & jobs near you"
              switchValue={settings.useLocation}
              onSwitchChange={handleLocationToggle}
            />
            <Row
              icon={<Feather name="wifi" size={17} color={ORANGE} />}
              title="Data saver"
              subtitle="Load lower-quality photos"
              switchValue={settings.dataSaver}
              onSwitchChange={(v) => updateSettings({ dataSaver: v })}
            />
            <Row
              icon={<Feather name="trash-2" size={17} color={ORANGE} />}
              title="Clear cache"
              subtitle={clearing ? "Clearing…" : "Frees up space on your phone"}
              onPress={clearing ? undefined : handleClearCache}
              last
            />
          </View> */}
        </ScrollView>

        {/* Language / currency bottom sheets */}
        <LanguageSheet
          visible={picker === "language"}
          onClose={() => setPicker(null)}
          value={settings.language}
          onSelect={(language) => updateSettings({ language })}
        />
        <CurrencySheet
          visible={picker === "currency"}
          onClose={() => setPicker(null)}
          value={settings.currency}
          onSelect={(currency) => updateSettings({ currency })}
        />
      </SafeAreaView>

      {dialog}
    </View>
  );
};

export default AppSettingsScreen;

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
    headerTitle: {
      fontSize: 18,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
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
      paddingVertical: 12,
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
    rowText: { flex: 1 },
    rowTitle: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    rowSubtitle: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      marginTop: 2,
    },
    switchDisabled: { opacity: 0.5 },
  });
