import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { RentalGridSkeleton } from "../../components/rental/rental-skeletons";
import { getErrorMessage } from "../../lib/api/client";
import {
    useArtisansByCategory,
    useSearchArtisans,
} from "../../lib/api/queries/userArtisans";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import {
    ARTISAN_CATEGORIES,
    findArtisanCategory,
} from "../../lib/artisan-categories";
import { firstImage } from "../../lib/image";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/* ------------------------------- Data ------------------------------- */
// "all" shows the dashboard services; the others call getArtisansByCategory
type CategoryId = "all" | string;
type SortId = "recommended" | "az";

const SORTS: { id: SortId; label: string }[] = [
  { id: "recommended", label: "Recommended" },
  { id: "az", label: "Name: A to Z" },
];

/** One card on the screen, whichever endpoint it came from */
interface ArtisanItem {
  id: string;
  title: string;
  /** the trade, e.g. "Plumber" */
  tag?: string;
  location: string;
  image?: string;
  /** only services on the dashboard have a rate */
  rate?: string;
  /** extra details the artisan page can show straight away */
  params?: Record<string, string>;
}

/* ------------------------------ Helpers ------------------------------ */
const place = (city?: string, state?: string) =>
  [city, state].filter(Boolean).join(", ");

const naira = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? `₦${n.toLocaleString("en-NG")}` : "";
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

/* ------------------------------- Card ------------------------------- */
const ArtisanCard = ({
  item,
  width,
  onPress,
}: {
  item: ArtisanItem;
  width: number;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { width },
        pressed && { opacity: 0.92 },
      ]}
    >
      <View style={styles.cardImageBox}>
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.cardImage}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={[styles.cardImage, styles.cardImageFallback]}>
            <Text style={styles.cardInitials}>{initialsOf(item.title)}</Text>
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        {!!item.tag && (
          <Text style={styles.cardTag} numberOfLines={1}>
            {item.tag}
          </Text>
        )}
        <Text style={styles.cardName} numberOfLines={2}>
          {item.title}
        </Text>
        {!!item.location && (
          <View style={styles.cardLocRow}>
            <Feather name="map-pin" size={11} color={ORANGE} />
            <Text style={styles.cardLoc} numberOfLines={1}>
              {item.location}
            </Text>
          </View>
        )}
        {!!item.rate && (
          <Text style={styles.cardPrice} numberOfLines={1}>
            {item.rate}
          </Text>
        )}
      </View>
    </Pressable>
  );
};

/* ------------------------------- Screen ------------------------------- */
/**
 * Artisans, inside the employer dashboard (a hidden tab):
 * the same layout as the Homes page.
 */
const EmployerArtisans = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  /** text / icon colour on the header (white on the dark navy, ink on the light header) */
  const ink = t.isDark ? "#FFFFFF" : "#001D40";
  const { width } = useWindowDimensions();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const [sort, setSort] = useState<SortId>("recommended");
  const [sortOpen, setSortOpen] = useState(false);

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

  const cat = category === "all" ? undefined : findArtisanCategory(category);

  // Searching -> getArtisanByLocation. Otherwise "All" -> dashboard, or one category.
  const dashboard = useUserDashboard(!searching && !cat);
  const byCategory = useArtisansByCategory(
    searching || !cat ? undefined : cat.api,
  );
  const serverSearch = useSearchArtisans(debounced);
  const source = searching ? serverSearch : cat ? byCategory : dashboard;
  const paged = searching ? serverSearch : cat ? byCategory : null;

  const items: ArtisanItem[] = useMemo(() => {
    // artisans (people) from the category and search calls
    const fromPeople = (pages: { data: any[] }[] | undefined) =>
      (pages ?? [])
        .flatMap((pg) => pg.data)
        .filter((a) => {
          // the location search covers every trade, so narrow it to the category here
          if (!searching || !cat) return true;
          const trade = a.categoryForJob ?? a.categoryForArtisan;
          // if the server did not say the trade, keep the artisan rather than hide them
          return !trade || trade.toLowerCase() === cat.api.toLowerCase();
        })
        .map((a) => {
          const trade =
            a.categoryForJob ?? a.categoryForArtisan ?? cat?.label ?? "";
          const loc = place(a.city, a.state);
          const img = firstImage(a.image);
          return {
            id: a._id as string,
            title: a.fullName as string,
            tag: trade || undefined,
            location: loc,
            image: img,
            params: {
              name: a.fullName,
              trade,
              location: loc,
              image: img ?? "",
            },
          };
        });

    if (searching) return fromPeople(serverSearch.data?.pages);
    if (cat) return fromPeople(byCategory.data?.pages);

    // "All": the services artisans uploaded
    return (dashboard.data?.artisans ?? []).map((s) => {
      const rate = naira(s.rate);
      return {
        id: s._id,
        title: s.service,
        tag: s.category || undefined,
        location: place(s.area, s.cityState),
        image: firstImage(s.photos),
        rate: rate
          ? `${rate}${s.rateType ? ` / ${String(s.rateType).toLowerCase()}` : ""}`
          : "Price on request",
      };
    });
  }, [searching, cat, dashboard.data, byCategory.data, serverSearch.data]);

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
    if (sort === "az")
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [items, search, sort, searching]);

  const isFiltering = !!cat || search.trim().length > 0;

  // On the plain "All" view the artisans are split in two: featured, then the rest
  const { featured, recommended } = useMemo(() => {
    if (isFiltering)
      return {
        featured: [] as ArtisanItem[],
        recommended: [] as ArtisanItem[],
      };
    const count = Math.min(4, Math.ceil(results.length / 2));
    return {
      featured: results.slice(0, count),
      recommended: results.slice(count),
    };
  }, [results, isFiltering]);

  const loading = source.isLoading;
  const failed = source.isError && !loading;
  const refreshing = source.isRefetching && !paged?.isFetchingNextPage;

  const clearAll = () => {
    setSearch("");
    setCategory("all");
    setSort("recommended");
  };

  const gridWidth = (width - SIDE * 2 - GAP) / 2;

  const renderCard = (a: ArtisanItem) => (
    <ArtisanCard
      key={a.id}
      item={a}
      width={gridWidth}
      onPress={() =>
        router.push({
          pathname: "/jobs/service/[id]" as any,
          params: { id: a.id, ...(a.params ?? {}) },
        })
      }
    />
  );

  const sectionTitle = cat
    ? `${cat.label} artisans`
    : search.trim()
      ? `Results for “${search.trim()}”`
      : "All artisans";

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

          {/* back + title (Artisans is opened from the dashboard, it is not a tab) */}
          <View style={styles.welcomeRow}>
            <Pressable
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.navigate("/employerdashboard/home" as Href)
              }
              style={styles.roundBtn}
              accessibilityLabel="Go back"
            >
              <Feather name="chevron-left" size={20} color={ink} />
            </Pressable>
            <Text style={styles.welcomeName} numberOfLines={1}>
              Artisans
            </Text>
          </View>

          {/* headline */}
          <Text style={styles.eyebrow} numberOfLines={1} adjustsFontSizeToFit>
            VERIFIED ARTISANS. TRUSTED SKILLS.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Hire Your Next <Text style={{ color: ORANGE }}>Artisan</Text>
          </Text>

          {/* search */}
          <View style={styles.searchBox}>
            <Feather name="search" size={18} color="#8A93A5" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Find artisans in a city or state"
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

          {/* sort */}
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
              onRefresh={() => source.refetch()}
              tintColor={ORANGE}
            />
          }
        >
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
            {ARTISAN_CATEGORIES.map((c) => {
              const on = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => selectCategory(on ? "all" : c.id)}
                  style={[styles.tile, styles.tileThird, on && styles.tileOn]}
                >
                  <View style={[styles.tileImg, styles.tileImgSmall]}>
                    <View style={styles.tileIcon}>
                      <MaterialCommunityIcons
                        name={c.icon}
                        size={28}
                        color={c.color}
                      />
                    </View>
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
                <Text style={styles.emptyTitle}>Couldn’t load artisans</Text>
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
                  {isFiltering ? "No artisans match" : "No artisans yet"}
                </Text>
                <Text style={styles.emptySub}>
                  {isFiltering
                    ? "Try a different search or category."
                    : "Services uploaded by verified artisans will show up here."}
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
                            Featured artisans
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

export default EmployerArtisans;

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
    tileThird: { width: "31.8%" },
    tileIcon: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
    },
    tileImg: { height: 84, backgroundColor: t.w(0.06) },
    tileImgSmall: { height: 64 },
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

    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },

    card: {
      borderRadius: 22,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.07,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: t.isDark ? 0 : 2,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      overflow: "hidden",
    },
    cardImageBox: { height: 128, backgroundColor: t.w(0.08) },
    cardImage: { width: "100%", height: "100%" },
    cardImageFallback: { alignItems: "center", justifyContent: "center" },
    cardBody: { padding: 12, gap: 4 },
    cardTag: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },
    cardName: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      lineHeight: 19,
      color: t.text,
      minHeight: 38,
    },
    cardInitials: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 30,
      color: ORANGE,
    },
    cardLocRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    cardLoc: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    cardPrice: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },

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
