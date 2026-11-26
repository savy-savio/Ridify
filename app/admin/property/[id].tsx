import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar, Pill, dateOf, naira } from "../../../components/admin/ui";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { PropertyMediaCarousel } from "../../../components/property/media-carousel";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { useAdmin } from "../../../store/admin-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const HERO_HEIGHT = 320;
const DANGER = "#E5484D";

const titleCase = (s?: string) =>
  (s ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

export default function AdminPropertyDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { properties, kyc, users, removeProperty } = useAdmin();
  // pop-up used to confirm deleting this property (it asks for a reason)
  const { show: showDialog, dialog } = useAppDialog();

  const p = (Array.isArray(properties) ? properties : []).find((x) => x?.id === id);

  const askDelete = () => {
    if (!p) return;
    showDialog({
      variant: "warning",
      title: "Delete this property?",
      message: `“${p.title}” will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      askReason: true,
      reasonPlaceholder: "Reason for deleting (required)",
      errorTitle: "Could not delete property",
      // the button shows a spinner until the server answers, then we leave this page
      onPrimary: async (reason) => {
        await removeProperty(p.id, reason ?? "");
        router.back();
      },
      secondaryLabel: "Cancel",
    });
  };

  if (!p) {
    return (
      <View style={[styles.notFound, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
        <AuthBackground />
        <Feather name="home" size={28} color={t.muted} />
        <Text style={styles.notFoundTitle}>Property not found</Text>
        <Text style={styles.metaText}>This property no longer exists.</Text>
        <Pressable style={styles.notFoundButton} onPress={() => router.back()}>
          <Text style={styles.notFoundButtonText}>Go back</Text>
        </Pressable>
        {dialog}
      </View>
    );
  }

  const images = p.images && p.images.length ? p.images : p.image ? [p.image] : [];
  const videos = Array.isArray(p.videos) ? p.videos : [];
  const amenities = Array.isArray(p.amenities) ? p.amenities : [];
  const landlord = users.find((u) => u.id === p.landlordId);
  const landlordName = p.landlordName || landlord?.name || "";
  const owner = kyc.find((k) => k.userId === p.landlordId);

  const statusColor = p.available ? t.green : t.blue;
  const type = p.propertyType ? titleCase(p.propertyType) : "";
  const listed = p.createdAt ? dateOf(p.createdAt) : "—";

  const facts = [
    { icon: "bed-outline", value: String(p.bedrooms ?? 0), label: "Bedrooms" },
    { icon: "shower", value: String(p.bathrooms ?? 0), label: "Bathrooms" },
    ...(p.area ? [{ icon: "ruler", value: `${p.area.toLocaleString()} m²`, label: "Area" }] : []),
  ] as { icon: "bed-outline" | "shower" | "ruler"; value: string; label: string }[];

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <AuthBackground />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Photos and videos in one carousel (tap a photo or video to see it full screen) */}
        <PropertyMediaCarousel images={images} videos={videos} height={HERO_HEIGHT} fullscreen />

        {/* Details */}
        <View style={styles.body}>
          <View style={styles.badgesRow}>
            <View style={[styles.statusPill, { backgroundColor: t.card, borderWidth: 1, borderColor: statusColor }]}>
              <Text style={[styles.statusPillText, { color: statusColor }]}>
                {p.available ? "Available" : "Occupied"}
              </Text>
            </View>
            {!!type && (
              <View style={styles.typePill}>
                <Text style={styles.typeText}>{type}</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{titleCase(p.title)}</Text>

          {!!p.address && (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={t.muted} />
              <Text style={styles.addressText}>{p.address}</Text>
            </View>
          )}
          {listed !== "—" && (
            <View style={styles.metaRow}>
              <Feather name="calendar" size={13} color={t.muted} />
              <Text style={styles.metaText}>Listed {listed}</Text>
            </View>
          )}
          <View style={styles.metaRow}>
            <Feather name="hash" size={13} color={t.muted} />
            <Text style={styles.metaText} selectable>
              Listing ID: {p.id.slice(-8)}
            </Text>
          </View>

          {/* Facts */}
          <View style={styles.statsRow}>
            {facts.map((s) => (
              <View key={s.label} style={styles.statCard}>
                <View style={styles.statIcon}>
                  <MaterialCommunityIcons name={s.icon} size={18} color={AUTH.orange} />
                </View>
                <Text style={styles.statValue}>{s.value}</Text>
                <Text style={styles.statLabel}>{s.label}</Text>
              </View>
            ))}
          </View>

          {/* About */}
          {!!p.about && (
            <>
              <Text style={styles.sectionTitle}>About this home</Text>
              <Text style={styles.description}>{p.about}</Text>
            </>
          )}

          {/* Amenities */}
          {amenities.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Amenities</Text>
              <View style={styles.amenitiesGrid}>
                {amenities.map((a) => (
                  <View key={a} style={styles.amenityPill}>
                    <Feather name="check" size={14} color={t.green} />
                    <Text style={styles.amenityText}>{titleCase(a)}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Landlord */}
          {!!p.landlordId && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 22 }]}>Listed by</Text>
              <Pressable
                onPress={() => router.push(`/admin/user/${p.landlordId}` as any)}
                style={({ pressed }) => [styles.landlordCard, pressed && { opacity: 0.9 }]}
              >
                <Avatar name={landlordName || "Landlord"} size={48} solid image={landlord?.image} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.landlordLabel}>Landlord</Text>
                  <Text style={styles.landlordName} numberOfLines={1}>
                    {landlordName || "View landlord"}
                  </Text>
                </View>
                {owner?.verified && <Pill tone="verified" />}
                <Feather name="chevron-right" size={18} color={t.w(0.45)} />
              </Pressable>
            </>
          )}
        </View>
      </ScrollView>

      {/* Floating back button */}
      <View style={[styles.topBar, { top: insets.top + 8 }]} pointerEvents="box-none">
        <Pressable style={styles.circleButton} onPress={() => router.back()} accessibilityLabel="Go back">
          <Feather name="chevron-left" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Fixed bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View>
          <Text style={styles.priceLabel}>Rent</Text>
          <Text style={styles.price}>
            {naira(p.price)}
            <Text style={styles.priceUnit}>/year</Text>
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.9 }]}
          onPress={askDelete}
        >
          <Feather name="trash-2" size={16} color="#FFFFFF" />
          <Text style={styles.deleteText}>Delete property</Text>
        </Pressable>
      </View>

      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    scrollContent: { paddingBottom: 24 },

    notFound: {
      flex: 1,
      backgroundColor: t.bg,
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    notFoundTitle: { fontSize: 16, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    notFoundButton: {
      marginTop: 8,
      height: 44,
      paddingHorizontal: 24,
      borderRadius: 22,
      backgroundColor: t.btn,
      justifyContent: "center",
    },
    notFoundButtonText: { fontSize: 14, fontFamily: "PlusJakartaSans-SemiBold", color: t.onBtn },

    topBar: {
      position: "absolute",
      left: 20,
      right: 20,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    circleButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(17,23,38,0.6)",
      borderWidth: 1,
      borderColor: t.w(0.18),
      justifyContent: "center",
      alignItems: "center",
    },

    /* Body */
    body: { paddingHorizontal: 20, paddingTop: 6 },
    badgesRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
    statusPill: {
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 5,
      justifyContent: "center",
    },
    statusPillText: { fontSize: 12, fontFamily: "PlusJakartaSans-SemiBold" },
    typePill: {
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 5,
      justifyContent: "center",
    },
    typeText: { fontSize: 12, fontFamily: "PlusJakartaSans-SemiBold", color: t.text },

    title: {
      fontSize: 24,
      lineHeight: 30,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 8,
    },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 6 },
    metaText: { fontSize: 13, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    addressText: { fontSize: 13, fontFamily: "PlusJakartaSans-Regular", color: t.muted, flex: 1 },

    statsRow: { flexDirection: "row", gap: 10, marginTop: 16, marginBottom: 24 },
    statCard: {
      flex: 1,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 14,
      gap: 2,
    },
    statIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    statValue: { fontSize: 16, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    statLabel: { fontSize: 11, fontFamily: "PlusJakartaSans-Regular", color: t.muted },

    sectionTitle: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 8,
    },
    description: {
      fontSize: 14,
      lineHeight: 22,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.w(0.75),
    },

    amenitiesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    amenityPill: {
      width: "48.5%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    amenityText: { fontSize: 13, fontFamily: "PlusJakartaSans-SemiBold", color: t.text },

    landlordCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    landlordLabel: { fontSize: 11, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    landlordName: { fontSize: 14.5, fontFamily: "PlusJakartaSans-Bold", color: t.text, marginTop: 1 },

    /* Fixed bottom bar */
    bottomBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: t.bgA(0.94),
      borderTopWidth: 1,
      borderTopColor: t.cardBorder,
    },
    priceLabel: { fontSize: 11, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    price: { fontSize: 20, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    priceUnit: { fontSize: 12, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    deleteButton: {
      height: 50,
      paddingHorizontal: 22,
      borderRadius: 25,
      backgroundColor: DANGER,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    deleteText: { fontSize: 14, fontFamily: "PlusJakartaSans-SemiBold", color: "#FFFFFF" },
  });