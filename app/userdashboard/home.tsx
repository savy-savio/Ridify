import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ImageSourcePropType,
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
import { HomeCard, type HomeCardData } from "../../components/home/home-card";
import { AdBanner, type BannerAction } from "../../components/rental/ad-banner";
import { RentalGridSkeleton } from "../../components/rental/rental-skeletons";
import { getErrorMessage } from "../../lib/api/client";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useSavedToggle } from "../../lib/api/queries/saved";
import {
  usePropertiesByCategory,
  useSearchProperties,
  useUserDashboard,
} from "../../lib/api/queries/userProperties";
import type { PropertyCategory } from "../../lib/api/types";
import { firstImage } from "../../lib/image";
import { useUserStore } from "../../store/user-store";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/* ------------------------------- Data ------------------------------- */
// "all" shows the home dashboard; the others call getPropertiesByCategory
type CategoryId = "all" | PropertyCategory;
type SortId = "recommended" | "low" | "high";

/** A photo from Unsplash (free to use under the Unsplash License), sized for a tile */
const unsplash = (photoId: string) => ({
  uri: `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=600&q=70`,
});

/**
 * The four category tiles, with real photos.
 * The icon shows behind each photo, so a tile still looks right if a photo cannot load.
 */
const TILES: {
  id: PropertyCategory;
  label: string;
  icon: keyof typeof Feather.glyphMap;
  image: ImageSourcePropType;
}[] = [
  {
    id: "apartment",
    label: "Apartment",
    icon: "home",
    image: unsplash("photo-1766321258844-6541b34b2940"),
  },
  {
    id: "studio",
    label: "Studio",
    icon: "square",
    image: unsplash("photo-1683181181112-6ba857b1d2a9"),
  },
  {
    id: "serviced",
    label: "Serviced",
    icon: "star",
    // a photo that is already in the app
    image: require("../../assets/onboarding/onboarding1.jpg"),
  },
  {
    id: "shop",
    label: "Shop",
    icon: "shopping-bag",
    image: unsplash("photo-1612012060786-58a0bf29474c"),
  },
];

const SORTS: { id: SortId; label: string }[] = [
  { id: "recommended", label: "Recommended" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];

/** One card on the screen, whichever endpoint it came from */
interface HomeItem extends HomeCardData {
  views?: number; // how many times the home was viewed
}

/* ------------------------------ Helpers ------------------------------ */
const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "R";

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

/* ------------------------------- Screen ------------------------------- */
const Home = () => {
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

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const [sort, setSort] = useState<SortId>("recommended");
  const [sortOpen, setSortOpen] = useState(false);
  // hearts are saved on the server (POST saveProperty / DELETE unSaveProperty)
  const saved = useSavedToggle();

  // picking a category scrolls down to the results
  const scrollRef = useRef<ScrollView>(null);
  const resultsY = useRef(0);
  const selectCategory = (id: CategoryId) => {
    setCategory(id);
    scrollRef.current?.scrollTo({
      y: Math.max(0, resultsY.current - 8),
      animated: true,
    });
  };

  // wait a moment after typing before asking the server
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(search.trim()), 400);
    return () => clearTimeout(id);
  }, [search]);
  const searching = debounced.length >= 2;

  // Searching -> getByLocation. Otherwise "All" -> dashboard, or one category.
  const dashboard = useUserDashboard(!searching && category === "all");
  const byCategory = usePropertiesByCategory(
    searching || category === "all" ? undefined : category,
  );
  // with a category selected, the server searches inside that category
  const serverSearch = useSearchProperties(
    debounced,
    category === "all" ? undefined : category,
  );
  const source = searching
    ? serverSearch
    : category === "all"
      ? dashboard
      : byCategory;
  const paged = searching
    ? serverSearch
    : category === "all"
      ? null
      : byCategory;

  const items: HomeItem[] = useMemo(() => {
    if (searching) {
      // server search results (already inside the chosen category)
      return (serverSearch.data?.pages ?? [])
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
  }, [searching, category, dashboard.data, byCategory.data, serverSearch.data]);

  // a one-letter search filters what is loaded; real searches come from the server
  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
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
  }, [items, search, sort, searching]);

  const isFiltering = category !== "all" || search.trim().length > 0;

  // On the plain "All" view the homes are split in two:
  //  - featured: the most viewed homes
  //  - recommended: everything else
  const { featured, recommended } = useMemo(() => {
    if (isFiltering)
      return { featured: [] as HomeItem[], recommended: [] as HomeItem[] };
    const count = Math.min(4, Math.ceil(results.length / 2));
    const top = [...results]
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, count);
    const ids = new Set(top.map((h) => h.id));
    return {
      featured: top,
      recommended: results.filter((h) => !ids.has(h.id)),
    };
  }, [results, isFiltering]);

  const toggleSave = (p: HomeItem) =>
    saved.toggle(p.id, {
      _id: p.id,
      title: p.title,
      city: p.location,
      state: "",
      price: p.price,
    });

  const loading = source.isLoading;
  const failed = source.isError && !loading;
  const refreshing = source.isRefetching && !paged?.isFetchingNextPage;

  const clearAll = () => {
    setSearch("");
    setCategory("all");
    setSort("recommended");
  };

  const gridWidth = (width - SIDE * 2 - GAP) / 2;
  const bannerWidth = width - SIDE * 2;

  const onBannerAction = (_a: BannerAction, slideId: string) => {
    if (slideId === "rentals")
      router.navigate("/userdashboard/rentals" as Href);
    else if (slideId === "artisans") router.push("/jobs/artisans" as Href);
    else if (slideId === "jobs") router.push("/jobs/all" as Href);
    else selectCategory("all"); // homes, all-in-one
  };

  const renderCard = (p: HomeItem) => (
    <HomeCard
      key={p.id}
      item={p}
      width={gridWidth}
      saved={saved.isSaved(p.id)}
      onToggleSave={() => toggleSave(p)}
      onPress={() =>
        router.push({ pathname: "/property/[id]", params: { id: p.id } })
      }
    />
  );

  const sectionTitle =
    category !== "all"
      ? `${titleCase(category)} homes`
      : search.trim()
        ? `Results for “${search.trim()}”`
        : "All homes";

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
              onPress={() => router.push("/userdashboard/profile" as Href)}
              style={styles.avatarRing}
              accessibilityLabel="Open profile"
            >
              {profile?.image ? (
                <Image
                  source={{ uri: firstImage(profile.image) }}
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
            VERIFIED HOMES. TRUSTED LANDLORDS.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Find Your Next <Text style={{ color: ORANGE }}>Home</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search Lekki, Ikeja, Wuse 2..."
              placeholderTextColor="#8A93A5"
              style={styles.searchInput}
              autoCorrect={false}
              returnKeyType="search"
            />
            {!!search && (
              <Pressable onPress={() => setSearch("")} hitSlop={10}>
                <Feather name="x" size={16} color="#8A93A5" />
              </Pressable>
            )}
          </View>

          {/* sort + saved */}
          <View style={styles.locRow}>
            <Pressable
              style={styles.locSelect}
              onPress={() => setSortOpen(true)}
            >
              <View style={styles.pinCircle}>
                <Feather name="sliders" size={14} color={ORANGE} />
              </View>
              <Text style={styles.locText} numberOfLines={1}>
                {SORTS.find((s) => s.id === sort)?.label}
              </Text>
              <Feather name="chevron-down" size={18} color={ink} />
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => router.push("/userdashboard/saved" as Href)}
              accessibilityLabel="Saved homes"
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
              refreshing={refreshing}
              onRefresh={() => {
                source.refetch();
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
                  style={[styles.tile, styles.tileWide, on && styles.tileOn]}
                >
                  <View style={styles.tileImg}>
                    <View style={styles.tileIcon}>
                      <Feather name={c.icon} size={28} color={ORANGE} />
                    </View>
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

          {/* Results (the page scrolls here when a category is picked) */}
          <View
            onLayout={(e) => {
              resultsY.current = e.nativeEvent.layout.y;
            }}
          >
            {loading ? (
              <RentalGridSkeleton count={6} />
            ) : failed ? (
              <View style={styles.center}>
                <View style={styles.emptyIcon}>
                  <Feather name="wifi-off" size={24} color={ORANGE} />
                </View>
                <Text style={styles.emptyTitle}>Couldn’t load homes</Text>
                <Text style={styles.emptySub}>
                  {getErrorMessage(source.error)}
                </Text>
                <Pressable
                  style={styles.retry}
                  onPress={() => source.refetch()}
                >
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
                    ? "Try a different search or category."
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
                {isFiltering ? (
                  <>
                    <View style={styles.sectionHead}>
                      <Text style={styles.sectionTitle}>
                        {`${sectionTitle} · ${results.length}`}
                      </Text>
                      <Pressable onPress={clearAll} hitSlop={10}>
                        <Text style={styles.sectionLink}>Clear</Text>
                      </Pressable>
                    </View>
                    <View style={styles.grid}>{results.map(renderCard)}</View>
                  </>
                ) : (
                  <>
                    {featured.length > 0 && (
                      <>
                        <View style={styles.sectionHead}>
                          <Text style={styles.sectionTitle}>
                            Featured homes
                          </Text>
                        </View>
                        <View style={styles.grid}>
                          {featured.map(renderCard)}
                        </View>
                      </>
                    )}
                    {recommended.length > 0 && (
                      <>
                        <View style={styles.sectionHead}>
                          <Text style={styles.sectionTitle}>
                            Recommended for you
                          </Text>
                        </View>
                        <View style={styles.grid}>
                          {recommended.map(renderCard)}
                        </View>
                      </>
                    )}
                  </>
                )}

                {paged?.isFetchingNextPage && (
                  <View style={{ marginTop: GAP }}>
                    <RentalGridSkeleton count={2} withHeader={false} />
                  </View>
                )}

                {!!paged?.hasNextPage && !paged?.isFetchingNextPage && (
                  <Pressable
                    style={styles.more}
                    onPress={() => paged?.fetchNextPage()}
                  >
                    <Text style={styles.moreText}>Load more</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Sort */}
      <Modal
        visible={sortOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSortOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setSortOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>Sort by</Text>
          {SORTS.map((s) => {
            const on = s.id === sort;
            return (
              <Pressable
                key={s.id}
                style={[styles.option, on && styles.optionOn]}
                onPress={() => {
                  setSort(s.id);
                  setSortOpen(false);
                }}
              >
                <Text style={[styles.optionText, on && styles.optionTextOn]}>
                  {s.label}
                </Text>
                {on && <Feather name="check" size={18} color={ORANGE} />}
              </Pressable>
            );
          })}
        </View>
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
    tileWide: { width: "48.5%" },
    tileIcon: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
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
