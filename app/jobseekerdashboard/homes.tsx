import { Feather, Ionicons } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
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
import DashboardExtras from "../../components/home/dashboard-extras";
import { firstImage } from "../../lib/image";
import { useSavedToggle } from "../../lib/api/queries/saved";
import {
  usePropertiesByCategory,
  useSearchProperties,
  useUserDashboard,
} from "../../lib/api/queries/userProperties";
import type { PropertyCategory } from "../../lib/api/types";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useUserStore } from "../../store/user-store";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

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
const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "A";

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
  return status === "unavailable" || status === "notavailable" || status === "rented" || status === "sold";
};

/* ------------------------------ Pieces ------------------------------ */
const PropertyRow = ({
  item,
  favorite,
  onToggleFavorite,
}: {
  item: HomeItem;
  favorite: boolean;
  onToggleFavorite: () => void;
}) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
    <Pressable
      style={styles.rowCard}
      onPress={() =>
        router.push({ pathname: "/property/[id]", params: { id: item.id } })
      }
    >
      {item.image ? (
        <Image source={{ uri: item.image }} style={styles.rowImage} />
      ) : (
        <View style={styles.rowImagePlaceholder}>
          <Feather name="home" size={26} color={t.w(0.35)} />
        </View>
      )}
      <View style={styles.rowContent}>
        {!!item.tag && (
          <View style={styles.typeRow}>
            <Text style={styles.typeText}>{item.tag.toUpperCase()}</Text>
          </View>
        )}
        <Text style={styles.rowTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.locationRow}>
          <Feather name="map-pin" size={11} color={t.muted} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        <View style={styles.rowFooter}>
          <Text style={styles.rowPrice}>{formatPrice(item.price)}</Text>
          {!!item.beds && !!item.baths && (
            <Text style={styles.rowSpecs}>
              {item.beds}bd · {item.baths}ba
            </Text>
          )}
        </View>
      </View>
      <Pressable style={styles.rowHeart} onPress={onToggleFavorite} hitSlop={8}>
        <Ionicons
          name={favorite ? "heart" : "heart-outline"}
          size={20}
          color={favorite ? ORANGE : t.w(0.7)}
        />
      </Pressable>
    </Pressable>
  )
};

const FeaturedCard = ({
  item,
  favorite,
  onToggleFavorite,
}: {
  item: HomeItem;
  favorite: boolean;
  onToggleFavorite: () => void;
}) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
    <Pressable
      style={styles.featuredCard}
      onPress={() =>
        router.push({ pathname: "/property/[id]", params: { id: item.id } })
      }
    >
      <View style={styles.featuredImageWrapper}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.featuredImage} />
        ) : (
          <View
            style={[
              styles.featuredImage,
              { alignItems: "center", justifyContent: "center", backgroundColor: t.w(0.06) },
            ]}
          >
            <Feather name="home" size={30} color={t.w(0.35)} />
          </View>
        )}
        {item.verified && (
          <View style={styles.verifiedBadge}>
            <Feather name="check-circle" size={12} color={t.green} />
            <Text style={styles.verifiedBadgeText}>Verified</Text>
          </View>
        )}
        <Pressable style={styles.heartButton} onPress={onToggleFavorite} hitSlop={8}>
          <Ionicons
            name={favorite ? "heart" : "heart-outline"}
            size={20}
            color={favorite ? ORANGE : "#FFFFFF"}
          />
        </Pressable>
        <View style={styles.priceBadge}>
          <Text style={styles.priceBadgeText}>{formatPrice(item.price)}</Text>
        </View>
      </View>

      <View style={styles.featuredContent}>
        <View style={styles.featuredTitleRow}>
          <Text style={styles.featuredTitle} numberOfLines={1}>
            {item.title}
          </Text>
        </View>
        <View style={styles.locationRow}>
          <Feather name="map-pin" size={12} color={t.muted} />
          <Text style={styles.locationText} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        {(!!item.beds || !!item.baths || !!item.area) && (
          <View style={styles.specsRow}>
            {!!item.beds && (
              <View style={styles.specItem}>
                <Feather name="grid" size={12} color={t.muted} />
                <Text style={styles.specText}>{item.beds} bd</Text>
              </View>
            )}
            {!!item.baths && (
              <View style={styles.specItem}>
                <Feather name="droplet" size={12} color={t.muted} />
                <Text style={styles.specText}>{item.baths} ba</Text>
              </View>
            )}
            {!!item.area && <Text style={styles.specText}>{item.area} ft²</Text>}
          </View>
        )}
      </View>
    </Pressable>
  )
};

/* ------------------------------- Screen ------------------------------- */
const Home = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const profile = useUserStore((s) => s.profile);
  const unreadNotifications = useUnreadNotificationCount().data ?? 0;
  const name = profile?.fullName || "Welcome";
  const avatarUri = firstImage(profile?.image);

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId>("all");
  const [sort, setSort] = useState<SortId>("recommended");
  const [showSheet, setShowSheet] = useState(false);
  // hearts are saved on the server (POST saveProperty / DELETE unSaveProperty)
  const saved = useSavedToggle();

  // wait a moment after typing before asking the server
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(id);
  }, [query]);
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
  const source = searching ? search : category === "all" ? dashboard : byCategory;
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
      return (dashboard.data?.homes ?? [])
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
        }));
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
            [p.title, p.location, p.tag ?? ""].some((s) => s.toLowerCase().includes(q)),
        );
    if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
    if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [items, query, sort, searching]);

  const isFiltering = category !== "all" || query.trim().length > 0;

  // On the plain "All" view the homes are split in two:
  //  - featured: the most viewed homes
  //  - recommended: everything else
  const { featured, recommended } = useMemo(() => {
    if (isFiltering) return { featured: [] as HomeItem[], recommended: [] as HomeItem[] };
    const count = Math.min(4, Math.ceil(results.length / 2));
    const top = [...results]
      .sort((a, b) => (b.views ?? 0) - (a.views ?? 0))
      .slice(0, count);
    const ids = new Set(top.map((h) => h.id));
    return { featured: top, recommended: results.filter((h) => !ids.has(h.id)) };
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
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Fixed at the top: greeting, notifications and search */}
        <View style={styles.fixedTop}>
          <View style={styles.header}>
            <Pressable style={styles.profileRow} onPress={() => router.push("/jobseekerdashboard/profile" as Href)}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.greeting}>{greeting()}</Text>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
              </View>
            </Pressable>

            <Pressable
              style={styles.bellButton}
              onPress={() => router.push("/notifications")}
            >
              <Feather name="bell" size={20} color={t.text} />
              {unreadNotifications > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>

          <View style={styles.searchRow}>
            <View style={styles.searchInputWrapper}>
              <Feather name="search" size={18} color={t.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search Lekki, Ikeja, Wuse 2..."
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
            <Pressable style={styles.filterButton} onPress={() => setShowSheet(true)}>
              <Feather name="sliders" size={18} color="#FFFFFF" />
              {sheetActive && <View style={styles.filterDot} />}
            </Pressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => source.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {/* Category pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryRow}
          >
            {CATEGORIES.map((c) => {
              const selected = category === c.id;
              return (
                <Pressable
                  key={c.id}
                  style={[styles.categoryPill, selected && styles.categoryPillSelected]}
                  onPress={() => setCategory(c.id)}
                >
                  <Feather
                    name={c.icon}
                    size={14}
                    color={selected ? "#FFFFFF" : t.w(0.8)}
                  />
                  <Text
                    style={[styles.categoryText, selected && styles.categoryTextSelected]}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={ORANGE} />
              <Text style={styles.emptySub}>
                {searching ? "Searching…" : "Loading homes…"}
              </Text>
            </View>
          ) : failed ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="wifi-off" size={26} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>Couldn’t load homes</Text>
              <Text style={styles.emptySub}>{getErrorMessage(source.error)}</Text>
              <Pressable style={styles.clearButton} onPress={() => source.refetch()}>
                <Text style={styles.clearButtonText}>Try again</Text>
              </Pressable>
            </View>
          ) : results.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name="search" size={26} color={ORANGE} />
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
                <Pressable style={styles.clearButton} onPress={clearAll}>
                  <Text style={styles.clearButtonText}>Clear filters</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              {isFiltering ? (
                <>
                  <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>
                      {`${results.length} ${results.length === 1 ? "home" : "homes"} found`}
                    </Text>
                    <Pressable onPress={clearAll} hitSlop={10}>
                      <Text style={styles.seeAllText}>Clear</Text>
                    </Pressable>
                  </View>
                  <View style={styles.rowList}>
                    {results.map((p) => (
                      <PropertyRow
                        key={p.id}
                        item={p}
                        favorite={saved.isSaved(p.id)}
                        onToggleFavorite={() => toggleSave(p)}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <>
                  {/* Featured properties */}
                  <View style={styles.sectionHeader}>
                    <View>
                      <Text style={styles.sectionTitle}>Featured properties</Text>
                      <Text style={styles.sectionSubtitle}>Most viewed homes</Text>
                    </View>
                    <Pressable onPress={() => router.push("/all-homes" as Href)} hitSlop={10}>
                      <Text style={styles.seeAllText}>See all</Text>
                    </Pressable>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.featuredRow}
                  >
                    {featured.map((p) => (
                      <FeaturedCard
                        key={p.id}
                        item={p}
                        favorite={saved.isSaved(p.id)}
                        onToggleFavorite={() => toggleSave(p)}
                      />
                    ))}
                  </ScrollView>

                  {/* Recommended for you */}
                  {recommended.length > 0 && (
                    <>
                      <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Recommended for you</Text>
                      </View>
                      <View style={styles.rowList}>
                        {recommended.map((p) => (
                          <PropertyRow
                            key={p.id}
                            item={p}
                            favorite={saved.isSaved(p.id)}
                            onToggleFavorite={() => toggleSave(p)}
                          />
                        ))}
                      </View>
                    </>
                  )}
                </>
              )}

              {hasMore && (
                <Pressable
                  style={styles.loadMoreButton}
                  onPress={() => paged?.fetchNextPage()}
                  disabled={paged?.isFetchingNextPage}
                >
                  {paged?.isFetchingNextPage ? (
                    <ActivityIndicator color={ORANGE} />
                  ) : (
                    <Text style={styles.loadMoreText}>Load more</Text>
                  )}
                </Pressable>
              )}
            </>
          )}

          {/* Jobs and artisans from the dashboard (hidden while searching or filtering) */}
          {!isFiltering && <DashboardExtras />}
        </ScrollView>
      </SafeAreaView>

      {/* Sort */}
      <Modal
        visible={showSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSheet(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.overlay} onPress={() => setShowSheet(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Sort</Text>
              <Pressable hitSlop={10} onPress={() => setSort("recommended")}>
                <Text style={styles.seeAllText}>Reset</Text>
              </Pressable>
            </View>

            <Text style={styles.sheetLabel}>SORT BY</Text>
            {SORTS.map((s) => {
              const selected = sort === s.id;
              return (
                <Pressable key={s.id} style={styles.sheetOption} onPress={() => setSort(s.id)}>
                  <Text style={[styles.sheetOptionText, selected && styles.sheetOptionSelected]}>
                    {s.label}
                  </Text>
                  {selected && <Feather name="check" size={18} color={ORANGE} />}
                </Pressable>
              );
            })}

            <Pressable
              style={({ pressed }) => [styles.doneButton, pressed && { opacity: 0.9 }]}
              onPress={() => setShowSheet(false)}
            >
              <Text style={styles.doneButtonText}>Show {results.length} homes</Text>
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

  fixedTop: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.06),
  },
  scrollContent: { paddingTop: 16, paddingBottom: 28 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  profileRow: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  avatarFallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.2)",
    borderWidth: 1,
    borderColor: "rgba(255,133,0,0.4)",
  },
  avatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 16, color: t.accentText },
  greeting: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
  name: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
    color: t.text,
  },
  bellButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  bellBadge: {
    position: "absolute",
    top: 7,
    right: 7,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
  },
  bellBadgeText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 9, color: "#FFFFFF" },

  searchRow: { flexDirection: "row", gap: 12 },
  searchInputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 26,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  searchInput: {
    flex: 1,
    padding: 0,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    color: t.text,
  },
  filterButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  filterDot: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: ORANGE,
  },

  categoryRow: { paddingHorizontal: 20, gap: 10, paddingBottom: 6 },
  categoryPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  categoryPillSelected: { backgroundColor: ORANGE, borderColor: ORANGE },
  categoryText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    color: t.w(0.8),
  },
  categoryTextSelected: { color: "#FFFFFF" },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 14,
  },
  sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
  sectionSubtitle: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  seeAllText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.accentText },

  featuredRow: { paddingHorizontal: 20, gap: 14 },
  featuredCard: {
    width: 270,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  featuredImageWrapper: { height: 170 },
  featuredImage: { width: "100%", height: "100%" },
  verifiedBadge: {
    position: "absolute",
    top: 12,
    left: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: "rgba(10,16,30,0.7)",
  },
  verifiedBadgeText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: "#FFFFFF" },
  heartButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,16,30,0.6)",
  },
  priceBadge: {
    position: "absolute",
    left: 12,
    bottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: ORANGE,
  },
  priceBadgeText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 12, color: "#FFFFFF" },
  featuredContent: { padding: 14 },
  featuredTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  featuredTitle: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 16,
    color: t.text,
  },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12, color: t.text },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  locationText: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  specsRow: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 10 },
  specItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  specText: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },

  rowList: { paddingHorizontal: 20, gap: 12 },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  rowImage: { width: 92, height: 92, borderRadius: 16 },
  rowContent: { flex: 1 },
  typeRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  typeText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    letterSpacing: 0.4,
    color: t.accentText,
  },
  rowTitle: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  rowFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  rowPrice: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },
  rowSpecs: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
  rowHeart: { alignSelf: "flex-start", padding: 4 },

  empty: { alignItems: "center", paddingTop: 60, paddingHorizontal: 30 },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.14)",
  },
  emptyTitle: {
    marginTop: 18,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
    color: t.text,
  },
  emptySub: {
    marginTop: 6,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    color: t.muted,
  },
  clearButton: {
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 18,
    backgroundColor: ORANGE,
  },
  clearButtonText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: "#FFFFFF" },

  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: t.scrim },
  sheet: {
    backgroundColor: t.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.w(0.22),
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sheetTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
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
  sheetOptionText: { fontFamily: "PlusJakartaSans-Medium", fontSize: 15, color: t.text },
  sheetOptionSelected: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 16,
  },
  switchSub: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  doneButton: {
    height: 54,
    marginTop: 6,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
  },
  doneButtonText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: "#FFFFFF" },
  rowImagePlaceholder: {
    width: 92,
    height: 92,
    borderRadius: 16,
    backgroundColor: t.w(0.06),
    alignItems: "center",
    justifyContent: "center",
  },
  centerBox: { alignItems: "center", paddingVertical: 60, paddingHorizontal: 30, gap: 10 },
  loadMoreButton: {
    alignSelf: "center",
    marginTop: 16,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.w(0.2),
  },
  loadMoreText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },
});