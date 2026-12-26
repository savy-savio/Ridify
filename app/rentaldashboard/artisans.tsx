import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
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
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { firstImage } from "../../lib/image";

const ORANGE = AUTH.orange;

const naira = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0
    ? `₦${n.toLocaleString("en-NG")}`
    : "Price on request";
};

export default function RentalArtisans() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dashboard = useUserDashboard();
  const [query, setQuery] = useState("");

  const all = dashboard.data?.artisans ?? [];

  // filter what is loaded by service, trade, area or city
  const artisans = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((s) =>
      [s.service, s.category, s.area, s.cityState, s.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [all, query]);

  const refreshing = dashboard.isRefetching && !dashboard.isLoading;

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={20} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Artisans</Text>
            <Text style={styles.subtitle}>
              {dashboard.isLoading
                ? "Loading…"
                : `${all.length} ${all.length === 1 ? "service" : "services"} available`}
            </Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <Feather name="search" size={18} color={t.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by service, trade or city"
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
              <Text style={styles.centerSub}>Loading artisans…</Text>
            </View>
          ) : dashboard.isError ? (
            <View style={styles.center}>
              <Feather name="wifi-off" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>Couldn’t load artisans</Text>
              <Text style={styles.centerSub}>
                {getErrorMessage(dashboard.error)}
              </Text>
              <Pressable
                style={styles.button}
                onPress={() => dashboard.refetch()}
              >
                <Text style={styles.buttonText}>Try again</Text>
              </Pressable>
            </View>
          ) : artisans.length === 0 ? (
            <View style={styles.center}>
              <Feather name="users" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>
                {query.trim() ? "No artisans found" : "No artisans yet"}
              </Text>
              <Text style={styles.centerSub}>
                {query.trim()
                  ? `Nothing matches “${query.trim()}”. Try another word.`
                  : "Services uploaded by verified artisans will show up here."}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {artisans.map((s) => {
                const image = firstImage(s.photos);
                const location = [s.area, s.cityState]
                  .filter(Boolean)
                  .join(", ");
                return (
                  <Pressable
                    key={s._id}
                    style={({ pressed }) => [
                      styles.card,
                      pressed && { opacity: 0.92 },
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: "/jobs/service/[id]" as any,
                        params: { id: s._id },
                      })
                    }
                  >
                    {image ? (
                      <Image
                        source={{ uri: image }}
                        style={styles.photo}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.photo, styles.photoFallback]}>
                        <Feather name="tool" size={24} color={t.muted} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>
                        {s.service}
                      </Text>
                      {!!s.category && (
                        <Text style={styles.trade} numberOfLines={1}>
                          {s.category}
                          {s.engagement ? ` · ${s.engagement}` : ""}
                        </Text>
                      )}
                      {!!location && (
                        <View style={styles.locationRow}>
                          <Feather name="map-pin" size={11} color={t.muted} />
                          <Text style={styles.locationText} numberOfLines={1}>
                            {location}
                          </Text>
                        </View>
                      )}
                      <Text style={styles.rate}>
                        {naira(s.rate)}
                        {s.rateType
                          ? ` / ${String(s.rateType).toLowerCase()}`
                          : ""}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={18} color={t.muted} />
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
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.text,
    },
    content: { padding: 20, paddingBottom: 32 },
    list: { gap: 12 },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.w(0.1),
      backgroundColor: t.w(0.04),
    },
    photo: { width: 72, height: 72, borderRadius: 16 },
    photoFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.08),
    },
    name: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    trade: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    locationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 5,
    },
    locationText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    rate: {
      marginTop: 5,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: ORANGE,
    },
    center: {
      alignItems: "center",
      paddingVertical: 70,
      paddingHorizontal: 30,
      gap: 10,
    },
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
    buttonText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
  });
