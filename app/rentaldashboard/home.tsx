import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { AdBanner, type BannerAction } from "../../components/rental/ad-banner";
import { RentalCard } from "../../components/rental/rental-card";
import { RentalGridSkeleton } from "../../components/rental/rental-skeletons";
import { getErrorMessage } from "../../lib/api/client";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useRentals } from "../../lib/api/queries/rental";
import { useReceivedRentalRequests } from "../../lib/api/queries/rentalRequest";
import type { Rental } from "../../lib/api/rental";
import {
  ALL_LOCATIONS,
  LOCATIONS,
  categoryLabel,
} from "../../lib/rental-format";
import { useIsRentalOwner, useMyId } from "../../lib/use-rental-owner";
import {
  useMySavedRentals,
  useRentalSaved,
} from "../../store/rental-saved-store";
import { useUserStore } from "../../store/user-store";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "R";

/** The six category tiles (photos come from the Ridify website) */
const TILES = [
  {
    id: "Vehicles",
    label: "Vehicles",
    image: require("../../assets/categories/vehicles.jpg"),
  },
  {
    id: "Electronics",
    label: "Electronics",
    image: require("../../assets/categories/electronics.jpg"),
  },
  {
    id: "Tools",
    label: "Tools",
    image: require("../../assets/categories/tools.jpg"),
  },
  {
    id: "Appliances",
    label: "Appliances",
    image: require("../../assets/categories/appliances.jpg"),
  },
  {
    id: "Furniture",
    label: "Furniture",
    image: require("../../assets/categories/furniture.jpg"),
  },
  {
    id: "Other",
    label: "Other",
    image: require("../../assets/categories/other.jpg"),
  },
];

const toCard = (r: Rental) => ({
  id: r._id,
  itemName: r.itemName,
  category: r.category,
  location: r.location,
  rentalPrice: r.rentalPrice,
  pricingDuration: r.pricingDuration,
  photo: r.itemPhotos?.[0],
  availableFrom: r.availableFrom,
  availableUntil: r.availableUntil,
  vendor: (r as any).vendorName ?? (r as any).ownerName,
});

export default function RentalHome() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const { width } = useWindowDimensions();

  const profile = useUserStore((s) => s.profile);
  // unread notifications (GET /api/v1/notification/count), shown on the bell
  const unreadQuery = useUnreadNotificationCount();
  const unreadNotifications = unreadQuery.data ?? 0;
  const isOwner = useIsRentalOwner();
  const myId = useMyId();
  // owners: how many requests are waiting for an answer (GET /api/v1/request/requests?status=pending)
  const pendingReq = useReceivedRentalRequests("pending", {
    enabled: isOwner,
    limit: 1,
  });
  const pendingCount = pendingReq.data?.pages?.[0]?.total ?? 0;
  const { has } = useMySavedRentals(myId);
  const toggleSaved = useRentalSaved((s) => s.toggle);

  const [category, setCategory] = useState<string>("all");
  // picking a category scrolls down to the results
  const scrollRef = useRef<ScrollView>(null);
  const resultsY = useRef(0);
  const selectCategory = (id: string) => {
    setCategory(id);
    scrollRef.current?.scrollTo({
      y: Math.max(0, resultsY.current - 8),
      animated: true,
    });
  };
  const [location, setLocation] = useState(ALL_LOCATIONS);
  const [search, setSearch] = useState("");
  const [locOpen, setLocOpen] = useState(false);

  // GET /api/v1/rental/locationAndCategory (a page at a time, newest first)
  const query = useRentals(
    category,
    location === ALL_LOCATIONS ? "all" : location,
  );

  const items = useMemo(() => {
    const seen = new Set<string>();
    const rows: Rental[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const r of page.data) {
        if (seen.has(r._id) || r.isDeleted || r.archive) continue;
        seen.add(r._id);
        rows.push(r);
      }
    }
    return rows;
  }, [query.data]);

  // the server has no text search, so the search box filters what is already loaded
  const term = search.trim().toLowerCase();
  const filtered = term
    ? items.filter((r) =>
        [r.itemName, r.location, r.category, r.description]
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : items;

  const isDefaultView =
    category === "all" && !term && location === ALL_LOCATIONS;
  const featured = isDefaultView ? filtered.slice(0, 2) : [];
  const popular = isDefaultView ? filtered.slice(2, 4) : [];
  const recent = isDefaultView
    ? [...filtered]
        .sort(
          (x, y) =>
            new Date(y.createdAt ?? 0).getTime() -
            new Date(x.createdAt ?? 0).getTime(),
        )
        .slice(0, 2)
    : [];
  const recommended = isDefaultView ? filtered.slice(4, 6) : [];
  const rest = isDefaultView ? filtered.slice(6) : filtered;

  const gridWidth = (width - SIDE * 2 - GAP) / 2;
  const bannerWidth = width - SIDE * 2;

  const onBannerAction = (a: BannerAction) => {
    if (a.type === "category") selectCategory(a.id === "all" ? "all" : a.id);
    else router.push(a.href as Href);
  };

  const openRental = (id: string) => router.push(`/rentals/${id}` as Href);

  const renderCard = (r: Rental, w: number) => (
    <RentalCard
      key={r._id}
      item={toCard(r)}
      width={w}
      saved={has(r._id)}
      onToggleSave={() => toggleSaved(myId, r)}
      onPress={() => openRental(r._id)}
    />
  );

  const sectionTitle =
    category !== "all"
      ? categoryLabel(category)
      : term
        ? `Results for “${search.trim()}”`
        : location !== ALL_LOCATIONS
          ? `Rentals in ${location}`
          : "All rentals";

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.isDark ? "light" : "dark"}
        backgroundColor={t.isDark ? "#001D40" : "#FFFFFF"}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["left", "right"]}>
        {/* Welcome header */}
        <LinearGradient
          colors={t.isDark ? ["#001D40", "#1C2435"] : ["#FFFFFF", "#FFF1E0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 14 }]}
        >
          <View style={styles.heroBlobA} />
          <View style={styles.heroBlobB} />

          {/* profile + welcome back */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() => router.push("/rentaldashboard/profile" as Href)}
              style={styles.avatarRing}
              accessibilityLabel="Open profile"
            >
              {profile?.image ? (
                <Image
                  source={{ uri: profile.image }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarImg, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>
                    {initialsOf(profile?.fullName)}
                  </Text>
                </View>
              )}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.welcomeSmall}>Welcome back 👋</Text>
              <Text style={styles.welcomeName} numberOfLines={1}>
                {profile?.fullName?.trim() || "Ridify user"}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/notifications" as Href)}
              style={styles.roundBtn}
              accessibilityLabel="Notifications"
            >
              <Feather name="bell" size={18} color={ink} />
              {unreadNotifications > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            EVERYDAY NEEDS. EXTRAORDINARY POSSIBILITIES.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Find Anything <Text style={{ color: ORANGE }}>to Rent</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search cars, equipment, electronics..."
              placeholderTextColor="#8A93A5"
              style={styles.searchInput}
              returnKeyType="search"
            />
            {!!search && (
              <Pressable onPress={() => setSearch("")} hitSlop={10}>
                <Feather name="x" size={16} color="#8A93A5" />
              </Pressable>
            )}
          </View>

          {/* location + saved */}
          <View style={styles.locRow}>
            <Pressable
              style={styles.locSelect}
              onPress={() => setLocOpen(true)}
            >
              <View style={styles.pinCircle}>
                <Feather name="map-pin" size={14} color={ORANGE} />
              </View>
              <Text style={styles.locText} numberOfLines={1}>
                {location === ALL_LOCATIONS ? "All Lagos locations" : location}
              </Text>
              <Feather name="chevron-down" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => router.push("/rentaldashboard/saved" as Href)}
              accessibilityLabel="Saved rentals"
            >
              <Feather name="heart" size={18} color={ink} />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              onRefresh={() => {
                query.refetch();
                unreadQuery.refetch();
              }}
              tintColor={ORANGE}
            />
          }
        >
          {/* Sliding advert banner */}
          <View style={styles.bannerWrap}>
            <AdBanner width={bannerWidth} onAction={onBannerAction} />
          </View>

          {/* Categories */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Browse categories</Text>
            <Pressable onPress={() => selectCategory("all")} hitSlop={10}>
              <Text
                style={[
                  styles.sectionLink,
                  category === "all" && { opacity: 0.5 },
                ]}
              >
                All
              </Text>
            </Pressable>
          </View>
          <View style={styles.tiles}>
            {TILES.map((c) => {
              const on = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => selectCategory(on ? "all" : c.id)}
                  style={[styles.tile, on && styles.tileOn]}
                >
                  <View style={styles.tileImg}>
                    <Image
                      source={c.image}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={200}
                    />
                  </View>
                  <Text
                    style={[styles.tileText, on && styles.tileTextOn]}
                    numberOfLines={1}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Owner entry point */}
          {isOwner && (
            <View style={styles.ownerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ownerTitle}>
                  Have something to rent out?
                </Text>
                <View style={styles.ownerLinks}>
                  <Pressable
                    onPress={() => router.push("/rentals/mine" as Href)}
                    style={styles.ownerLink}
                    hitSlop={8}
                  >
                    <Text style={styles.ownerLinkText}>My Rentals</Text>
                    <Feather
                      name="chevron-right"
                      size={14}
                      color={t.accentText}
                    />
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      router.push("/rentals/requests?as=owner" as Href)
                    }
                    style={styles.ownerLink}
                    hitSlop={8}
                  >
                    <Text style={styles.ownerLinkText}>Requests</Text>
                    {pendingCount > 0 && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>
                          {pendingCount > 99 ? "99+" : pendingCount}
                        </Text>
                      </View>
                    )}
                    <Feather
                      name="chevron-right"
                      size={14}
                      color={t.accentText}
                    />
                  </Pressable>
                </View>
              </View>
              <Pressable
                onPress={() => router.push("/rentals/list" as Href)}
                style={({ pressed }) => [
                  styles.listBtn,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Feather name="plus" size={16} color={t.onBtn} />
                <Text style={styles.listBtnText}>List an item</Text>
              </Pressable>
            </View>
          )}

          {/* Results (the page scrolls here when a category is picked) */}
          <View
            onLayout={(e) => {
              resultsY.current = e.nativeEvent.layout.y;
            }}
          >
            {query.isLoading ? (
              <RentalGridSkeleton count={6} />
            ) : query.isError ? (
              <View style={styles.center}>
                <View style={styles.emptyIcon}>
                  <Feather name="wifi-off" size={24} color={ORANGE} />
                </View>
                <Text style={styles.emptyTitle}>Couldn’t load rentals</Text>
                <Text style={styles.emptySub}>
                  {getErrorMessage(query.error)}
                </Text>
                <Pressable style={styles.retry} onPress={() => query.refetch()}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            ) : filtered.length === 0 ? (
              <View style={styles.center}>
                <View style={styles.emptyIcon}>
                  <Feather name="package" size={24} color={ORANGE} />
                </View>
                <Text style={styles.emptyTitle}>No rentals found</Text>
                <Text style={styles.emptySub}>
                  Try another category or location, or check back soon.
                </Text>
              </View>
            ) : (
              <>
                {[
                  { title: "Featured rentals", data: featured },
                  { title: "Popular near you", data: popular },
                  { title: "Recently added", data: recent },
                  { title: "Recommended for you", data: recommended },
                ].map(
                  (sec) =>
                    sec.data.length > 0 && (
                      <React.Fragment key={sec.title}>
                        <View style={styles.sectionHead}>
                          <Text style={styles.sectionTitle}>{sec.title}</Text>
                        </View>
                        <View style={styles.grid}>
                          {sec.data.map((r) => renderCard(r, gridWidth))}
                        </View>
                      </React.Fragment>
                    ),
                )}

                {rest.length > 0 && (
                  <>
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>
                        {isDefaultView ? "More to explore" : sectionTitle}
                      </Text>
                    </View>
                    <View style={styles.grid}>
                      {rest.map((r) => renderCard(r, gridWidth))}
                    </View>
                  </>
                )}

                {query.isFetchingNextPage && (
                  <View style={{ marginTop: GAP }}>
                    <RentalGridSkeleton count={2} withHeader={false} />
                  </View>
                )}

                {query.hasNextPage && !query.isFetchingNextPage && (
                  <Pressable
                    style={styles.more}
                    onPress={() => query.fetchNextPage()}
                  >
                    <Text style={styles.moreText}>Load more</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>

          {/* The renter's own requests */}
          <Pressable
            style={({ pressed }) => [
              styles.myReqBtn,
              pressed && { opacity: 0.9 },
            ]}
            onPress={() => router.push("/rentals/requests?as=renter" as Href)}
          >
            <Feather name="calendar" size={18} color={t.text} />
            <Text style={styles.myReqText}>My rental requests</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>

      {/* Location picker */}
      <Modal
        visible={locOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLocOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setLocOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Location</Text>
          <ScrollView style={{ maxHeight: 380 }} bounces={false}>
            {LOCATIONS.map((l) => {
              const on = l === location;
              return (
                <Pressable
                  key={l}
                  style={[styles.option, on && styles.optionOn]}
                  onPress={() => {
                    setLocation(l);
                    setLocOpen(false);
                  }}
                >
                  <Text style={[styles.optionText, on && styles.optionTextOn]}>
                    {l}
                  </Text>
                  {on && <Feather name="check" size={18} color={ORANGE} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    content: { paddingHorizontal: SIDE, paddingTop: 22, paddingBottom: 32 },

    hero: {
      width: "100%",
      borderBottomLeftRadius: 30,
      borderBottomRightRadius: 30,
      paddingHorizontal: SIDE,
      paddingBottom: 20,
      overflow: "hidden",
      zIndex: 2,
      borderBottomWidth: t.isDark ? 0 : 1,
      borderBottomColor: t.cardBorder,
      shadowColor: "#001D40",
      shadowOpacity: t.isDark ? 0.12 : 0.04,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: t.isDark ? 2 : 1,
    },
    heroBlobA: {
      position: "absolute",
      top: -70,
      right: -60,
      width: 190,
      height: 190,
      borderRadius: 95,
      backgroundColor: t.isDark
        ? "rgba(255,133,0,0.16)"
        : "rgba(255,133,0,0.12)",
    },
    heroBlobB: {
      position: "absolute",
      bottom: -60,
      left: -40,
      width: 140,
      height: 140,
      borderRadius: 70,
      backgroundColor: t.isDark
        ? "rgba(255,255,255,0.05)"
        : "rgba(0,29,64,0.04)",
    },
    welcomeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    avatarRing: {
      width: 54,
      height: 54,
      borderRadius: 27,
      padding: 2.5,
      borderWidth: 2,
      borderColor: ORANGE,
    },
    avatarImg: { width: "100%", height: "100%", borderRadius: 24 },
    avatarFallback: {
      backgroundColor: "rgba(255,133,0,0.22)",
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.isDark ? "#FFB866" : "#E36F00",
    },
    welcomeSmall: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12.5,
      color: t.isDark ? "rgba(255,255,255,0.72)" : "#5D6577",
    },
    welcomeName: {
      marginTop: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 19,
      letterSpacing: -0.3,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },
    roundBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.12)" : "#FFFFFF",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.16)" : "#E5E7EB",
    },

    bellBadge: {
      position: "absolute",
      top: -3,
      right: -3,
      minWidth: 17,
      height: 17,
      borderRadius: 9,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
      borderWidth: 1.5,
      borderColor: t.isDark ? "#001D40" : "#FFFFFF",
    },
    bellBadgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 9,
      color: "#FFFFFF",
    },

    eyebrow: {
      marginTop: 22,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 10.5,
      letterSpacing: 0.6,
      color: t.isDark ? "#FFA033" : "#E36F00",
    },
    heading: {
      marginTop: 6,
      marginBottom: 16,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 27,
      lineHeight: 34,
      letterSpacing: -0.6,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },

    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      height: 52,
      borderRadius: 16,
      paddingHorizontal: 16,
      backgroundColor: "#FFFFFF",
      borderWidth: 1,
      borderColor: t.isDark ? "#FFFFFF" : "#E5E7EB",
    },
    searchInput: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: "#1C2435",
      paddingVertical: 0,
    },

    locRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 12,
    },
    locSelect: {
      flex: 1,
      height: 50,
      borderRadius: 16,
      paddingLeft: 8,
      paddingRight: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },
    pinCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,133,0,0.2)" : "#FFF1E0",
    },
    locText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 13.5,
      color: t.isDark ? "#FFFFFF" : "#001D40",
    },
    heartBtn: {
      width: 50,
      height: 50,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },

    bannerWrap: { marginTop: 0 },

    sectionHead: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 26,
      marginBottom: 14,
    },
    sectionTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 19,
      color: t.text,
    },
    sectionLink: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.accentText,
    },

    tiles: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      rowGap: 10,
    },
    tile: {
      width: "31.8%",
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      overflow: "hidden",
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
    },
    tileOn: { borderColor: ORANGE, backgroundColor: t.orangeSoft },
    tileImg: { height: 84, backgroundColor: t.w(0.06) },
    tileText: {
      textAlign: "center",
      paddingVertical: 9,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.text,
      borderTopWidth: 1,
      borderTopColor: t.cardBorder,
    },
    tileTextOn: { color: t.accentText, fontFamily: "PlusJakartaSans-Bold" },

    ownerRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 26,
      paddingTop: 22,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
    },
    ownerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    ownerLinks: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginTop: 4,
    },
    ownerLink: { flexDirection: "row", alignItems: "center", gap: 4 },
    badge: {
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 5,
      backgroundColor: ORANGE,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 10,
      color: "#FFFFFF",
    },
    myReqBtn: {
      marginTop: 28,
      height: 54,
      borderRadius: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    myReqText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    ownerLinkText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12,
      color: t.accentText,
    },
    listBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 46,
      paddingHorizontal: 18,
      borderRadius: 16,
      backgroundColor: t.btn,
    },
    listBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: t.onBtn,
    },

    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },

    center: {
      alignItems: "center",
      paddingVertical: 50,
      paddingHorizontal: 24,
    },
    emptyIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },
    emptyTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    emptySub: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 19,
      color: t.muted,
    },
    retry: {
      marginTop: 16,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 14,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
    more: {
      marginTop: 18,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    moreText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },

    backdrop: { flex: 1, backgroundColor: t.scrim },
    sheet: {
      backgroundColor: t.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    handle: {
      alignSelf: "center",
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.w(0.25),
      marginBottom: 14,
    },
    sheetTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
      marginBottom: 8,
    },
    option: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 15,
      paddingHorizontal: 12,
      borderRadius: 14,
    },
    optionOn: { backgroundColor: t.orangeSoft },
    optionText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 15,
      color: t.text,
    },
    optionTextOn: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },
  });
