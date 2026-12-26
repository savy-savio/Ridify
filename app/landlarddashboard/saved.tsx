import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { RentalCard } from "../../components/rental/rental-card";
import { getErrorMessage } from "../../lib/api/client";
import {
    useSavedProperties,
    useSavedToggle,
} from "../../lib/api/queries/saved";
import { firstImage } from "../../lib/image";
import { useMyId } from "../../lib/use-rental-owner";
import {
    useMySavedRentals,
    useRentalSaved,
} from "../../store/rental-saved-store";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

type SavedTab = "properties" | "rentals";

/* ------------------------------ Helpers ------------------------------ */
const formatPrice = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/year`;

const place = (city?: string, state?: string) =>
  [city, state].filter(Boolean).join(", ");

/* ------------------------------ Pieces ------------------------------ */
const EmptyState = ({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  subtitle: string;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconCircle}>
        <Feather name={icon} size={26} color={ORANGE} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
    </View>
  );
};

/* ------------------------------- Screen ------------------------------- */
const Saved = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [activeTab, setActiveTab] = useState<SavedTab>("properties");
  const savedQuery = useSavedProperties(); // GET /api/v1/saved/getAllSaved
  // hearted rentals are kept on this phone (the rental API has no "saved" endpoint)
  const { width } = useWindowDimensions();
  const rentalCardWidth = (width - 20 * 2 - 12) / 2;
  const myId = useMyId();
  const { list: savedRentals } = useMySavedRentals(myId);
  const removeRental = useRentalSaved((s) => s.remove);
  const { unsave } = useSavedToggle(); // DELETE /api/v1/saved/unSaveProperty/{id}
  const visibleProperties = savedQuery.data ?? [];

  const tabs: { id: SavedTab; label: string; count: number }[] = [
    { id: "properties", label: "Properties", count: visibleProperties.length },
    { id: "rentals", label: "Rentals", count: savedRentals.length },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Fixed header and tabs */}
        <View style={styles.fixedTop}>
          <Text style={styles.headerTitle}>Saved</Text>
          <Text style={styles.headerSubtitle}>
            Homes and rentals you’ve saved
          </Text>

          <View style={styles.tabRow}>
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  style={[styles.tabButton, active && styles.tabButtonActive]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.countBubble,
                      active && styles.countBubbleActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.countText,
                        active && styles.countTextActive,
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={savedQuery.isRefetching}
              onRefresh={() => savedQuery.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {activeTab === "rentals" ? (
            savedRentals.length > 0 ? (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
                {savedRentals.map((r) => (
                  <RentalCard
                    key={r.id}
                    item={r}
                    width={rentalCardWidth}
                    saved
                    onToggleSave={() => removeRental(myId, r.id)}
                    onPress={() => router.push(`/rentals/${r.id}` as Href)}
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                icon="package"
                title="No saved rentals yet"
                subtitle="Tap the heart on any rental to keep it here."
              />
            )
          ) : savedQuery.isLoading ? (
            <View
              style={{ alignItems: "center", paddingVertical: 60, gap: 10 }}
            >
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : savedQuery.isError ? (
            <View
              style={{ alignItems: "center", paddingVertical: 50, gap: 10 }}
            >
              <EmptyState
                icon="wifi-off"
                title="Couldn’t load saved homes"
                subtitle={getErrorMessage(savedQuery.error)}
              />
              <Pressable
                style={styles.retryButton}
                onPress={() => savedQuery.refetch()}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : visibleProperties.length > 0 ? (
            <View style={styles.list}>
              {visibleProperties.map((record) => {
                const property = record.property;
                const image = firstImage(property.gallery);
                return (
                  <Pressable
                    key={record._id}
                    style={styles.card}
                    onPress={() =>
                      router.push({
                        pathname: "/property/[id]",
                        params: { id: property._id },
                      })
                    }
                  >
                    {image ? (
                      <Image source={{ uri: image }} style={styles.cardImage} />
                    ) : (
                      <View
                        style={[styles.cardImage, styles.cardImageFallback]}
                      >
                        <Feather name="home" size={24} color={t.w(0.35)} />
                      </View>
                    )}
                    <View style={styles.cardContent}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {property.title}
                      </Text>
                      <View style={styles.locationRow}>
                        <Feather name="map-pin" size={11} color={t.muted} />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {place(property.city, property.state)}
                        </Text>
                      </View>
                      <View style={styles.cardFooter}>
                        <Text style={styles.cardPrice}>
                          {formatPrice(property.price)}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      style={styles.bookmarkButton}
                      onPress={() => unsave(property._id)}
                      hitSlop={8}
                    >
                      <Feather name="bookmark" size={16} color="#FFFFFF" />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <EmptyState
              icon="home"
              title="No saved properties yet"
              subtitle="Homes you bookmark will show up here."
            />
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default Saved;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    fixedTop: {
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    headerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 28,
      color: t.text,
    },
    headerSubtitle: {
      marginTop: 3,
      marginBottom: 16,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },

    tabRow: {
      flexDirection: "row",
      padding: 4,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    tabButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingVertical: 11,
      borderRadius: 18,
    },
    tabButtonActive: { backgroundColor: ORANGE },
    tabText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.w(0.7),
    },
    tabTextActive: { color: "#FFFFFF" },
    countBubble: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.12),
    },
    countBubbleActive: { backgroundColor: "rgba(255,255,255,0.28)" },
    countText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: t.w(0.8),
    },
    countTextActive: { color: "#FFFFFF" },

    scrollContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 },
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
    cardImage: { width: 88, height: 88, borderRadius: 16 },
    cardContent: { flex: 1 },
    tagRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    tagText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 10,
      letterSpacing: 0.8,
      color: t.accentText,
    },
    cardTitle: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    locationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 4,
    },
    locationText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    employerText: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    cardFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 8,
    },
    cardPrice: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: t.text,
    },
    cardMeta: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    postedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    bookmarkButton: {
      alignSelf: "flex-start",
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },

    emptyState: { alignItems: "center", paddingTop: 70, paddingHorizontal: 30 },
    emptyIconCircle: {
      width: 72,
      height: 72,
      borderRadius: 36,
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
    emptySubtitle: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    cardImageFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    retryButton: {
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 18,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
  });
