import { Feather, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useMemo, useState } from "react";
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
import { AUTH, AuthBackground } from "../components/auth/auth-ui";
import { getErrorMessage } from "../lib/api/client";
import { firstImage } from "../lib/image";
import { useSavedToggle } from "../lib/api/queries/saved";
import { useUserDashboard } from "../lib/api/queries/userProperties";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;

const formatPrice = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/year`;

const toNumber = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const titleCase = (s?: string) => (s ? s[0].toUpperCase() + s.slice(1) : "");

/** Homes a renter should not see */
const isHidden = (p: { isDeleted?: boolean; archive?: boolean; status?: string }) => {
  if (p.isDeleted || p.archive) return true;
  const status = (p.status ?? "").replace(/[\s_-]/g, "").toLowerCase();
  return status === "unavailable" || status === "notavailable" || status === "rented" || status === "sold";
};

export default function AllHomes() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dashboard = useUserDashboard();
  const saved = useSavedToggle();
  const [query, setQuery] = useState("");

  const homes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (dashboard.data?.homes ?? [])
      .filter((p) => !isHidden(p))
      .filter(
        (p) =>
          !q ||
          [p.title, p.city, p.state, p.category, p.streetAddress]
            .filter(Boolean)
            .some((s) => String(s).toLowerCase().includes(q)),
      );
  }, [dashboard.data, query]);

  const total = (dashboard.data?.homes ?? []).filter((p) => !isHidden(p)).length;
  const refreshing = dashboard.isRefetching && !dashboard.isLoading;

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>All homes</Text>
            <Text style={styles.subtitle}>
              {dashboard.isLoading ? "Loading…" : `${total} ${total === 1 ? "home" : "homes"} available`}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Feather name="search" size={18} color={t.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, area or city"
            placeholderTextColor={t.w(0.4)}
            selectionColor={ORANGE}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")} hitSlop={10}>
              <Feather name="x-circle" size={18} color={t.muted} />
            </Pressable>
          )}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => dashboard.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {dashboard.isLoading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : dashboard.isError ? (
            <View style={styles.center}>
              <Feather name="wifi-off" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>Couldn’t load homes</Text>
              <Text style={styles.centerSub}>{getErrorMessage(dashboard.error)}</Text>
              <Pressable style={styles.button} onPress={() => dashboard.refetch()}>
                <Text style={styles.buttonText}>Try again</Text>
              </Pressable>
            </View>
          ) : homes.length === 0 ? (
            <View style={styles.center}>
              <Feather name="home" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>{query.trim() ? "No homes found" : "No homes yet"}</Text>
              <Text style={styles.centerSub}>
                {query.trim()
                  ? `Nothing matches “${query.trim()}”. Try another word.`
                  : "Listings will show up here as landlords publish them."}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {homes.map((p) => {
                const image = firstImage(p.gallery);
                const price = toNumber(p.rent);
                const place = [p.city, p.state].filter(Boolean).join(", ");
                const fav = saved.isSaved(p._id);
                return (
                  <Pressable
                    key={p._id}
                    style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
                    onPress={() =>
                      router.push({ pathname: "/property/[id]", params: { id: p._id } })
                    }
                  >
                    {image ? (
                      <Image source={{ uri: image }} style={styles.image} contentFit="cover" />
                    ) : (
                      <View style={[styles.image, styles.imageFallback]}>
                        <Feather name="home" size={26} color={t.w(0.35)} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      {!!p.category && (
                        <Text style={styles.tag}>{titleCase(p.category).toUpperCase()}</Text>
                      )}
                      <Text style={styles.name} numberOfLines={1}>
                        {p.title}
                      </Text>
                      <View style={styles.locationRow}>
                        <Feather name="map-pin" size={11} color={t.muted} />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {place}
                        </Text>
                      </View>
                      <View style={styles.footerRow}>
                        <Text style={styles.price}>{formatPrice(price)}</Text>
                        {!!p.beds && !!p.baths && (
                          <Text style={styles.specs}>
                            {p.beds}bd · {p.baths}ba
                          </Text>
                        )}
                      </View>
                    </View>
                    <Pressable
                      style={styles.heart}
                      hitSlop={8}
                      onPress={() =>
                        saved.toggle(p._id, {
                          _id: p._id,
                          title: p.title,
                          city: place,
                          state: "",
                          price,
                        })
                      }
                    >
                      <Ionicons
                        name={fav ? "heart" : "heart-outline"}
                        size={20}
                        color={fav ? ORANGE : t.w(0.7)}
                      />
                    </Pressable>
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
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 20, color: t.text },
    subtitle: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      height: 50,
      marginHorizontal: 20,
      marginTop: 14,
      paddingHorizontal: 16,
      borderRadius: 25,
      borderWidth: 1,
      borderColor: t.w(0.12),
      backgroundColor: t.w(0.05),
    },
    searchInput: {
      flex: 1,
      padding: 0,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.text,
    },
    content: { padding: 20, paddingBottom: 32 },
    list: { gap: 12 },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    image: { width: 92, height: 92, borderRadius: 16 },
    imageFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    tag: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      letterSpacing: 0.4,
      color: t.accentText,
    },
    name: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
    locationText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    footerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 8,
    },
    price: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },
    specs: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
    heart: { alignSelf: "flex-start", padding: 4 },
    center: { alignItems: "center", paddingVertical: 70, paddingHorizontal: 30, gap: 10 },
    centerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
      textAlign: "center",
    },
    centerSub: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
      textAlign: "center",
    },
    button: {
      marginTop: 12,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 18,
      backgroundColor: ORANGE,
    },
    buttonText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: "#FFFFFF" },
  });