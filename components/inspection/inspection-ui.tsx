import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { AUTH, AuthBackground } from "../auth/auth-ui";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";
import {
  asPerson,
  asProperty,
  formatInspectionDate,
  formatNaira,
  placeLine,
} from "../../lib/api/inspection";
import type { Inspection } from "../../lib/api/types";

/* ------------------------------------------------------------------ */
/* Status pill                                                         */
/* ------------------------------------------------------------------ */

const GOOD = ["approved", "accepted", "confirmed", "completed"];
const BAD = ["declined", "rejected", "cancelled", "canceled"];

export const statusLabel = (status?: string) => {
  const s = String(status ?? "pending");
  return s[0].toUpperCase() + s.slice(1);
};

export const InspectionStatusPill = ({ status }: { status?: string }) => {
  const { theme: t } = useTheme();
  const s = String(status ?? "pending").toLowerCase();
  const tone = GOOD.includes(s)
    ? { bg: t.greenSoft, fg: t.green }
    : BAD.includes(s)
      ? { bg: t.redSoft, fg: t.red }
      : { bg: t.amberSoft, fg: t.amber };
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: tone.bg,
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone.fg }} />
      <Text
        style={{ fontSize: 11.5, fontFamily: "PlusJakartaSans-SemiBold", color: tone.fg }}
      >
        {statusLabel(status)}
      </Text>
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Screen frame (background, header with back button)                  */
/* ------------------------------------------------------------------ */

export const InspectionScreen = ({
  title,
  children,
  footer,
}: {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <AuthBackground />
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable
          style={styles.backButton}
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
        >
          <Feather name="arrow-left" size={20} color={t.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{title}</Text>
        <View style={{ width: 40 }} />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
      {footer ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {footer}
        </View>
      ) : null}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* Loading / error / empty                                             */
/* ------------------------------------------------------------------ */

export const StateBox = ({
  kind,
  title,
  message,
  onRetry,
}: {
  kind: "loading" | "error" | "empty";
  title?: string;
  message?: string;
  onRetry?: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (kind === "loading") {
    return (
      <View style={styles.stateBox}>
        <ActivityIndicator color={AUTH.orange} />
      </View>
    );
  }
  return (
    <View style={styles.stateBox}>
      <View style={styles.stateIcon}>
        <Feather
          name={kind === "error" ? "wifi-off" : "calendar"}
          size={22}
          color={AUTH.orange}
        />
      </View>
      <Text style={styles.stateTitle}>{title}</Text>
      {!!message && <Text style={styles.stateText}>{message}</Text>}
      {kind === "error" && !!onRetry && (
        <Pressable style={styles.retry} onPress={onRetry}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      )}
    </View>
  );
};

/* ------------------------------------------------------------------ */
/* A small card with a title, used on the detail screens               */
/* ------------------------------------------------------------------ */

export const Section = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
};

export const InfoRow = ({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (!value) return null;
  return (
    <Pressable style={styles.infoRow} onPress={onPress} disabled={!onPress}>
      <View style={styles.infoIcon}>
        <Feather name={icon} size={15} color={t.accentText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={[styles.infoValue, !!onPress && { color: t.accentText }]}>{value}</Text>
      </View>
    </Pressable>
  );
};

/* ------------------------------------------------------------------ */
/* One row in a list of requests                                       */
/* ------------------------------------------------------------------ */

/**
 * mode "landlord": shows who asked to inspect
 * mode "user":     shows the landlord
 */
export const InspectionCard = ({
  item,
  mode,
  onPress,
}: {
  item: Inspection;
  mode: "landlord" | "user";
  onPress: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const property = asProperty(item.propertyId);
  const other = asPerson(mode === "landlord" ? item.inspectorId : item.landLordId);
  const rent = formatNaira(property?.rent);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <View style={styles.cardTop}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={styles.cardTitle}>
            {property?.title ?? "Property"}
          </Text>
          {!!placeLine(property) && (
            <View style={styles.cardLine}>
              <Feather name="map-pin" size={11} color={t.muted} />
              <Text numberOfLines={1} style={styles.cardMeta}>
                {placeLine(property)}
              </Text>
            </View>
          )}
        </View>
        <InspectionStatusPill status={item.status} />
      </View>

      <View style={styles.cardDivider} />

      <View style={styles.cardBottom}>
        <View style={styles.cardLine}>
          <Feather name="calendar" size={13} color={t.accentText} />
          <Text style={styles.cardWhen}>
            {formatInspectionDate(item.preferredDate)} · {item.preferredTime}
          </Text>
        </View>
        {!!other?.fullName && (
          <View style={styles.cardLine}>
            <Feather name="user" size={12} color={t.muted} />
            <Text numberOfLines={1} style={styles.cardMeta}>
              {mode === "landlord" ? "Requested by " : "Landlord: "}
              {other.fullName}
            </Text>
          </View>
        )}
        {!!rent && <Text style={styles.cardRent}>{rent}/year</Text>}
      </View>
    </Pressable>
  );
};

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingBottom: 12,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: { fontSize: 17, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: t.bgA(0.96),
      borderTopWidth: 1,
      borderTopColor: t.divider,
    },

    stateBox: { alignItems: "center", paddingVertical: 60, paddingHorizontal: 30, gap: 8 },
    stateIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 4,
    },
    stateTitle: { fontSize: 16, fontFamily: "PlusJakartaSans-Bold", color: t.text, textAlign: "center" },
    stateText: {
      fontSize: 12.5,
      lineHeight: 18,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      textAlign: "center",
    },
    retry: {
      marginTop: 10,
      height: 42,
      paddingHorizontal: 24,
      borderRadius: 21,
      backgroundColor: AUTH.orange,
      alignItems: "center",
      justifyContent: "center",
    },
    retryText: { fontSize: 13, fontFamily: "PlusJakartaSans-SemiBold", color: "#FFFFFF" },

    section: {
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      padding: 16,
      gap: 14,
    },
    sectionTitle: { fontSize: 13, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    infoIcon: {
      width: 34,
      height: 34,
      borderRadius: 12,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    infoLabel: { fontSize: 11, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    infoValue: {
      fontSize: 13.5,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
      marginTop: 1,
    },

    card: {
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      padding: 14,
    },
    cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    cardTitle: { fontSize: 15, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    cardLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
    cardMeta: { flex: 1, fontSize: 11.5, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    cardDivider: { height: 1, backgroundColor: t.divider, marginVertical: 12 },
    cardBottom: { gap: 2 },
    cardWhen: { fontSize: 13, fontFamily: "PlusJakartaSans-SemiBold", color: t.text },
    cardRent: {
      marginTop: 6,
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.accentText,
    },
  });