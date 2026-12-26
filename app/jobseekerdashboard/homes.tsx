import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { getErrorMessage } from "../../lib/api/client";
import { useSavedToggle } from "../../lib/api/queries/saved";
import {
  usePropertiesByCategory,
  useSearchProperties,
  useUserDashboard,
} from "../../lib/api/queries/userProperties";
import type { PropertyCategory } from "../../lib/api/types";
import { firstImage } from "../../lib/image";
import { ALL_LOCATIONS, LOCATIONS } from "../../lib/rental-format";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/* ------------------------------- Data ------------------------------- */
// "all" shows the home dashboard; the others call getPropertiesByCategory
type CategoryId = "all" | PropertyCategory;
type SortId = "recommended" | "low" | "high";

const CATEGORIES: {
  id: CategoryId;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}[] = [
  { id: "all", label: "All", icon: "grid" },
  { id: "apartment", label: "Apartment", icon: "home" },
  { id: "studio", label: "Studio", icon: "square" },
  { id: "serviced", label: "Serviced", icon: "star" },
  { id: "shop", label: "Shop", icon: "shopping-bag" },
];

const SORTS: { id: SortId; label: string }[] = [
  { id: "recommended", label: "Recommended" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];

/** One card on the screen, whichever endpoint it came from */
interface HomeItem {
  id: string;
  title: string;
  location: string;
  price: number;
  image?: string; // only the dashboard sends photos
  tag?: string; // category label (category endpoint only)
  beds?: number;
  baths?: number;
  area?: number;
  verified?: boolean; // the landlord passed verification
  views?: number; // how many times the home was viewed
}

/* ------------------------------ Helpers ------------------------------ */
const formatPrice = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/year`;

const place = (city?: string, state?: string) =>
  [city, state].filter(Boolean).join(", ");

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const toNumber = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** beds, baths and area as numbers (left out when the server does not send them) */
const specsOf = (p: {
  beds?: number | string;
  baths?: number | string;
  area?: number | string;
}) => ({
  beds: toNumber(p.beds) || undefined,
  baths: toNumber(p.baths) || undefined,
  area: toNumber(p.area) || undefined,
});

/** Homes a renter should not see */
const isHidden = (p: {
  isDeleted?: boolean;
  archive?: boolean;
  status?: string;
}) => {
  if (p.isDeleted || p.archive) return true;
  const status = (p.status ?? "").replace(/[\s_-]/g, "").toLowerCase();
  return (
    status === "unavailable" ||
    status === "notavailable" ||
    status === "rented" ||
    status === "sold"
  );
};

/* ------------------------------ Pieces ------------------------------ */
const HomeCard = ({
  item,
  width,
  favorite,
  onToggleFavorite,
}: {
  item: HomeItem;
  width: number;
  favorite: boolean;
  onToggleFavorite: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const specs = [
    item.beds && `${item.beds} bd`,
    item.baths && `${item.baths} ba`,
    item.area && `${item.area} ft²`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Pressable
      style={[styles.card, { width }]}
      onPress={() =>
        router.push({ pathname: "/property/[id]", params: { id: item.id } })
      }
    >
      <View style={styles.cardImage}>
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : (
          <Feather name="home" size={28} color={t.w(0.35)} />
        )}
        {item.verified && (
          <View style={styles.verified}>
            <Feather name="check-circle" size={11} color={t.green} />
            <Text style={styles.verifiedText}>Verified</Text>
          </View>
        )}
        <Pressable
          style={styles.cardHeart}
          onPress={onToggleFavorite}
          hitSlop={8}
          accessibilityLabel="Save home"
        >
          <Ionicons
            name={favorite ? "heart" : "heart-outline"}
            size={17}
            color={favorite ? ORANGE : "#FFFFFF"}
          />
        </Pressable>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.cardRow}>
          <Feather name="map-pin" size={11} color={t.muted} />
          <Text style={styles.cardMuted} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        {!!specs && (
          <Text style={[styles.cardMuted, { marginTop: 4 }]} numberOfLines={1}>
            {specs}
          </Text>
        )}
        <Text style={styles.cardPrice} numberOfLines={1}>
          {formatPrice(item.price)}
        </Text>
      </View>
    </Pressable>
  );
};

/* ------------------------------- Screen ------------------------------- */
const Home = () => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [location, setLocation] = useState(ALL_LOCATIONS);
  const [locOpen, setLocOpen] = useState(false);
  const area = location === ALL_LOCATIONS ? "" : location;
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const [sort, setSort] = useState<SortId>("recommended");
  const [showSheet, setShowSheet] = useState(false);
  // hearts are saved on the server (POST saveProperty / DELETE unSaveProperty)
  const saved = useSavedToggle();

  // wait a moment after typing before asking the server
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim() || area), 400);
    return () => clearTimeout(id);
  }, [query, area]);
  const searching = debounced.length >= 2;

  // Searching -> getByLocation. Otherwise "All" -> dashboard, or one category.
  const dashboard = useUserDashboard(!searching && category === "all");
  const byCategory = usePropertiesByCategory(
    searching || category === "all" ? undefined : category,
  );
  // with a category selected, the server searches inside that category
  const search = useSearchProperties(
    debounced,
    category === "all" ? undefined : category,
  );
  const source = searching
    ? search
    : category === "all"
      ? dashboard
      : byCategory;
  const paged = searching ? search : category === "all" ? null : byCategory;

  const items: HomeItem[] = useMemo(() => {
    if (searching) {
      // server search results (already inside the chosen category)
      return (search.data?.pages ?? [])
        .flatMap((pg) => pg.data)
        .filter((p) => !isHidden(p))
        .map((p) => ({
          id: p._id,
          title: p.title,
          location: place(p.city, p.state),
          price: toNumber(p.rent ?? p.price),
          image: firstImage(p.gallery),
          ...specsOf(p),
          tag: titleCase(p.category),
        }));
    }
    if (category === "all") {
      return (
        (dashboard.data?.homes ?? [])
          // the dashboard can still send deleted, archived or unavailable homes
          .filter((p) => !isHidden(p))
          .map((p) => ({
            id: p._id,
            title: p.title,
            location: place(p.city, p.state),
            price: toNumber(p.rent), // the server sends rent as text, e.g. "2000000"
            verified: !!p.landLordKycId,
            views: p.totalViews,
            image: firstImage(p.gallery),
            ...specsOf(p),
            tag: p.category ? titleCase(p.category) : undefined,
          }))
      );
    }
    return (byCategory.data?.pages ?? [])
      .flatMap((pg) => pg.data)
      .filter((p) => !isHidden(p))
      .map((p) => ({
        id: p._id,
        title: p.title,
        location: place(p.city, p.state),
        price: toNumber(p.rent ?? p.price),
        image: firstImage(p.gallery),
        ...specsOf(p),
        tag: titleCase(p.category),
      }));
  }, [searching, category, dashboard.data, byCategory.data, search.data]);

  // a one-letter search filters what is loaded; real searches come from the server
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = searching
      ? items
      : items.filter(
          (p) =>
            !q ||
            [p.title, p.location, p.tag ?? ""].some((s) =>
              s.toLowerCase().includes(q),
            ),
        );
    if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [items, query, sort, searching]);

  const isFiltering = category !== "all" || query.trim().length > 0 || !!area;

  // On the plain "All" view: most viewed first, then recommended, then the rest
  const sections = useMemo(() => {
    if (isFiltering) {
      const title = `${results.length} ${results.length === 1 ? "home" : "homes"} found`;
      return [{ title, data: results }];
    }
    const featured = [...results]
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, 2);
    const others = results.filter((h) => !featured.includes(h));
    return [
      { title: "Featured homes", data: featured },
      { title: "Recommended for you", data: others.slice(0, 4) },
      { title: "More to explore", data: others.slice(4) },
    ].filter((s) => s.data.length > 0);
  }, [results, isFiltering]);

  const toggleSave = (p: HomeItem) =>
    saved.toggle(p.id, {
      _id: p.id,
      title: p.title,
      city: p.location,
      state: "",
      price: p.price,
    });
  const sheetActive = sort !== "recommended";
  const loading = source.isLoading;
  const failed = source.isError && !loading;
  const refreshing = source.isRefetching && !paged?.isFetchingNextPage;
  const hasMore = !!paged?.hasNextPage;

  const clearAll = () => {
    setQuery("");
    setCategory("all");
    setSort("recommended");
    setLocation(ALL_LOCATIONS);
  };

  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const gridWidth = (width - SIDE * 2 - GAP) / 2;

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

          {/* back + title (Homes is opened from the Jobs screen, it is not a tab) */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.navigate("/jobseekerdashboard/jobs" as Href)
              }
              style={styles.roundBtn}
              accessibilityLabel="Go back"
            >
              <Feather name="chevron-left" size={20} color={ink} />
            </Pressable>
            <Text style={styles.welcomeName} numberOfLines={1}>
              Homes
            </Text>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            TRUSTED LANDLORDS. COMFORTABLE LIVING.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Find Your <Text style={{ color: ORANGE }}>Next Home</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search Lekki, Ikeja, Wuse 2..."
              placeholderTextColor="#8A93A5"
              style={styles.searchInput}
              returnKeyType="search"
            />
            {!!query && (
              <Pressable onPress={() => setQuery("")} hitSlop={10}>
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
                {location === ALL_LOCATIONS ? "All locations" : location}
              </Text>
              <Feather name="chevron-down" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() =>
                router.navigate("/jobseekerdashboard/saved" as Href)
              }
              accessibilityLabel="Saved homes"
            >
              <Feather name="heart" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => setShowSheet(true)}
              accessibilityLabel="Sort homes"
            >
              <Feather
                name="sliders"
                size={18}
                color={sheetActive ? ORANGE : ink}
              />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => source.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Browse categories</Text>
            <Pressable onPress={() => setCategory("all")} hitSlop={10}>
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
            {CATEGORIES.filter((c) => c.id !== "all").map((c) => {
              const on = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategory(on ? "all" : c.id)}
                  style={[styles.catTile, on && styles.tileOn]}
                >
                  <View style={styles.catIcon}>
                    <Feather name={c.icon} size={20} color={t.accentText} />
                  </View>
                  <Text
                    style={[styles.catText, on && styles.tileTextOn]}
                    numberOfLines={1}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ORANGE} />
              <Text style={styles.emptySub}>
                {searching ? "Searching…" : "Loading homes…"}
              </Text>
            </View>
          ) : failed ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="wifi-off" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>Couldn’t load homes</Text>
              <Text style={styles.emptySub}>
                {getErrorMessage(source.error)}
              </Text>
              <Pressable style={styles.retry} onPress={() => source.refetch()}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : results.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="search" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>
                {isFiltering ? "No homes match" : "No homes yet"}
              </Text>
              <Text style={styles.emptySub}>
                {isFiltering
                  ? "Try a different search, location or category."
                  : "Listings will show up here as landlords publish them."}
              </Text>
              {isFiltering && (
                <Pressable style={styles.retry} onPress={clearAll}>
                  <Text style={styles.retryText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              {sections.map((sec) => (
                <React.Fragment key={sec.title}>
                  <View style={styles.sectionHead}>
                    <Text style={styles.sectionTitle}>{sec.title}</Text>
                    {isFiltering ? (
                      <Pressable onPress={clearAll} hitSlop={10}>
                        <Text style={styles.sectionLink}>Clear</Text>
                      </Pressable>
                    ) : sec.title === "Featured homes" ? (
                      <Pressable
                        onPress={() => router.push("/all-homes" as Href)}
                        hitSlop={10}
                      >
                        <Text style={styles.sectionLink}>See all</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.grid}>
                    {sec.data.map((p) => (
                      <HomeCard
                        key={p.id}
                        item={p}
                        width={gridWidth}
                        favorite={saved.isSaved(p.id)}
                        onToggleFavorite={() => toggleSave(p)}
                      />
                    ))}
                  </View>
                </React.Fragment>
              ))}
              {hasMore && (
                <Pressable
                  style={styles.more}
                  onPress={() => paged?.fetchNextPage()}
                  disabled={paged?.isFetchingNextPage}
                >
                  {paged?.isFetchingNextPage ? (
                    <ActivityIndicator color={ORANGE} />
                  ) : (
                    <Text style={styles.moreText}>Load more</Text>
                  )}
                </Pressable>
              )}
            </>
          )}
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
                    setQuery("");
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

      {/* Sort */}
      <Modal
        visible={showSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSheet(false)}
        statusBarTranslucent
      >
        <Pressable
          style={styles.sortOverlay}
          onPress={() => setShowSheet(false)}
        >
          <Pressable
            style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
            onPress={() => {}}
          >
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Sort</Text>
              <Pressable hitSlop={10} onPress={() => setSort("recommended")}>
                <Text style={styles.sectionLink}>Reset</Text>
              </Pressable>
            </View>

            <Text style={styles.sheetLabel}>SORT BY</Text>
            {SORTS.map((s) => {
              const selected = sort === s.id;
              return (
                <Pressable
                  key={s.id}
                  style={styles.sheetOption}
                  onPress={() => setSort(s.id)}
                >
                  <Text
                    style={[
                      styles.sheetOptionText,
                      selected && styles.sheetOptionSelected,
                    ]}
                  >
                    {s.label}
                  </Text>
                  {selected && (
                    <Feather name="check" size={18} color={ORANGE} />
                  )}
                </Pressable>
              );
            })}

            <Pressable
              style={({ pressed }) => [
                styles.doneButton,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => setShowSheet(false)}
            >
              <Text style={styles.doneButtonText}>
                Show {results.length} homes
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

export default Home;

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
    bellBadge: {
      position: "absolute",
      top: -3,
      right: -3,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      paddingHorizontal: 4,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    bellBadgeText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 10,
      color: "#FFFFFF",
    },
    catTile: {
      width: "23%",
      alignItems: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    catIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    catText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.text,
    },
    card: {
      borderRadius: 18,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    cardImage: {
      height: 126,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    cardHeart: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(10,16,30,0.55)",
    },
    verified: {
      position: "absolute",
      left: 8,
      bottom: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 10,
      backgroundColor: "rgba(10,16,30,0.72)",
    },
    verifiedText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 10,
      color: "#FFFFFF",
    },
    cardBody: { padding: 11 },
    cardTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    cardRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 5,
    },
    cardMuted: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11.5,
      color: t.muted,
    },
    cardPrice: {
      marginTop: 8,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13.5,
      color: t.accentText,
    },
    sheetHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 14,
    },
    sheetLabel: {
      marginBottom: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      letterSpacing: 1.5,
      color: t.w(0.5),
    },
    sheetOption: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.07),
    },
    sheetOptionText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 15,
      color: t.text,
    },
    sheetOptionSelected: {
      fontFamily: "PlusJakartaSans-Bold",
      color: t.accentText,
    },
    doneButton: {
      height: 54,
      marginTop: 6,
      borderRadius: 27,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    doneButtonText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: "#FFFFFF",
    },
    sortOverlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: t.scrim,
    },
  });