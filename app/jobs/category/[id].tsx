import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { getErrorMessage } from "../../../lib/api/client";
import { firstImage } from "../../../lib/image";
import {
  useArtisansByCategory,
  useSearchArtisans,
} from "../../../lib/api/queries/userArtisans";
import { findArtisanCategory } from "../../../lib/artisan-categories";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

const place = (city?: string, state?: string) =>
  [city, state].filter(Boolean).join(", ");

const ArtisansByCategory = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // id is a category (e.g. "plumbing") or "all" when opened from the search bar
  const { id, q: initialQuery } = useLocalSearchParams<{ id: string; q?: string }>();
  const isAll = id === "all";
  const category = isAll ? undefined : findArtisanCategory(id);
  const unknownCategory = !isAll && !category;

  // search by city or state, after a short pause in typing
  const [query, setQuery] = useState(initialQuery ?? "");
  const [debounced, setDebounced] = useState((initialQuery ?? "").trim());
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(timer);
  }, [query]);
  const searching = debounced.length >= 2;

  // not searching -> this category's artisans. Searching -> getArtisanByLocation.
  const byCategory = useArtisansByCategory(searching ? undefined : category?.api);
  const search = useSearchArtisans(debounced);
  const q = searching ? search : byCategory;

  const artisans = useMemo(() => {
    const all = (q.data?.pages ?? []).flatMap((pg) => pg.data);
    // the location search covers every trade, so narrow it to this category here
    if (searching && category) {
      return all.filter((a) => {
        const trade = a.categoryForJob ?? a.categoryForArtisan;
        // if the server did not say the trade, keep the artisan rather than hide them
        return !trade || trade.toLowerCase() === category.api.toLowerCase();
      });
    }
    return all;
  }, [q.data, searching, category]);

  const total = q.data?.pages?.[0]?.total ?? artisans.length;
  const refreshing = q.isRefetching && !q.isFetchingNextPage;
  // "All" with nothing typed yet has nothing to list
  const waitingForSearch = isAll && !searching;
  const loading = !waitingForSearch && !unknownCategory && q.isLoading;
  const failed = !waitingForSearch && !unknownCategory && q.isError && !loading;

  const title = category ? `${category.label} artisans` : "Find artisans";
  const subtitle = searching
    ? `${artisans.length} ${artisans.length === 1 ? "artisan" : "artisans"} in “${debounced}”`
    : category && !loading && !failed
      ? `${total} ${total === 1 ? "artisan" : "artisans"} available`
      : "Search by city or state";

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
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {!unknownCategory && <Text style={styles.subtitle}>{subtitle}</Text>}
          </View>
          {category && (
            <View
              style={[
                styles.iconTile,
                { backgroundColor: `${t.tone(category.color)}26` },
              ]}
            >
              <MaterialCommunityIcons
                name={category.icon}
                size={22}
                color={t.tone(category.color)}
              />
            </View>
          )}
        </View>

        {/* Search by city or state */}
        {!unknownCategory && (
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color={t.muted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by city or state"
              placeholderTextColor={t.w(0.4)}
              selectionColor={ORANGE}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              returnKeyType="search"
              autoFocus={isAll && !initialQuery}
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={10}>
                <Feather name="x-circle" size={18} color={t.muted} />
              </Pressable>
            )}
          </View>
        )}

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => q.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {unknownCategory ? (
            <View style={styles.center}>
              <Feather name="alert-circle" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>Category not found</Text>
              <Pressable style={styles.button} onPress={() => router.back()}>
                <Text style={styles.buttonText}>Go back</Text>
              </Pressable>
            </View>
          ) : waitingForSearch ? (
            <View style={styles.center}>
              <Feather name="map-pin" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>Where do you need an artisan?</Text>
              <Text style={styles.centerSub}>
                Type a city or state, like Ikeja or Lagos.
              </Text>
            </View>
          ) : loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ORANGE} />
              <Text style={styles.centerSub}>
                {searching ? "Searching…" : "Loading artisans…"}
              </Text>
            </View>
          ) : failed ? (
            <View style={styles.center}>
              <Feather name="wifi-off" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>Couldn’t load artisans</Text>
              <Text style={styles.centerSub}>{getErrorMessage(q.error)}</Text>
              <Pressable style={styles.button} onPress={() => q.refetch()}>
                <Text style={styles.buttonText}>Try again</Text>
              </Pressable>
            </View>
          ) : artisans.length === 0 ? (
            <View style={styles.center}>
              <Feather name="users" size={26} color={ORANGE} />
              <Text style={styles.centerTitle}>
                {searching ? "No artisans found" : "No artisans yet"}
              </Text>
              <Text style={styles.centerSub}>
                {searching
                  ? `Nothing for “${debounced}”${category ? ` in ${category.label.toLowerCase()}` : ""}. Try another city or state.`
                  : `Verified ${category?.label.toLowerCase()} artisans will show up here.`}
              </Text>
              {q.hasNextPage && searching && (
                <Pressable style={styles.button} onPress={() => q.fetchNextPage()}>
                  <Text style={styles.buttonText}>Check more results</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              <View style={styles.list}>
                {artisans.map((a) => (
                  <Pressable
                    key={a._id}
                    style={styles.card}
                    onPress={() =>
                      router.push({
                        pathname: "/jobs/service/[id]" as any,
                        params: {
                          id: a._id,
                          name: a.fullName,
                          trade: a.categoryForJob ?? a.categoryForArtisan ?? category?.label ?? "",
                          location: place(a.city, a.state),
                          image: firstImage(a.image) ?? "",
                        },
                      })
                    }
                  >
                    {firstImage(a.image) ? (
                      <Image source={{ uri: firstImage(a.image) }} style={styles.avatar} />
                    ) : (
                      <View style={[styles.avatar, styles.avatarFallback]}>
                        <Text style={styles.avatarText}>{initialsOf(a.fullName)}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>
                        {a.fullName}
                      </Text>
                      <Text style={styles.trade} numberOfLines={1}>
                        {a.categoryForJob ?? a.categoryForArtisan ?? category?.label ?? "Artisan"}
                      </Text>
                      {!!place(a.city, a.state) && (
                        <View style={styles.locationRow}>
                          <Feather name="map-pin" size={11} color={t.muted} />
                          <Text style={styles.locationText} numberOfLines={1}>
                            {place(a.city, a.state)}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Feather name="chevron-right" size={18} color={t.muted} />
                  </Pressable>
                ))}
              </View>

              {q.hasNextPage && (
                <Pressable
                  style={styles.loadMore}
                  onPress={() => q.fetchNextPage()}
                  disabled={q.isFetchingNextPage}
                >
                  {q.isFetchingNextPage ? (
                    <ActivityIndicator color={ORANGE} />
                  ) : (
                    <Text style={styles.loadMoreText}>Load more</Text>
                  )}
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default ArtisansByCategory;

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
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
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
    avatar: { width: 60, height: 60, borderRadius: 30 },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.1),
    },
    avatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 20, color: t.text },
    name: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    trade: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 5 },
    locationText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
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
    loadMore: {
      alignSelf: "center",
      marginTop: 18,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.w(0.2),
    },
    loadMoreText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },
  });