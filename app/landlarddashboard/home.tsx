import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { InspectionCard } from "../../components/inspection/inspection-ui";
import { AdBanner, type BannerAction } from "../../components/rental/ad-banner";
import { availabilityToStatus, PropertyStatus } from "../../lib/api/landlord";
import { useLandlordInspections } from "../../lib/api/queries/inspection";
import { useLandlordVerification } from "../../lib/api/queries/landlord";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useMyProperties } from "../../lib/api/queries/property";
import { firstImage } from "../../lib/image";
import { guardUpload } from "../../lib/upload-gate";
import { useUserStore } from "../../store/user-store";
import CalendarModal from "./calendarmodal";

const ORANGE = AUTH.orange;
const SIDE = 20;
const GAP = 12;

/* ------------------------------- Types ------------------------------- */
interface Listing {
  id: string;
  title: string;
  location: string;
  price: string;
  status: PropertyStatus;
  image: string;
}

const formatPrice = (n: number) =>
  `₦${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/year`;

// Matches the colours used on the Listings tab
const makeStatusColors = (
  t: AppTheme,
): Record<PropertyStatus, { bg: string; text: string }> => ({
  Available: { bg: t.greenSoft, text: t.green },
  Rented: { bg: "rgba(255,133,0,0.18)", text: t.accentText },
  Sold: { bg: t.blueSoft, text: t.blue },
  Unavailable: { bg: t.w(0.1), text: t.w(0.65) },
});

// Listings shown on the home screen (the rest are on the Listings tab)
const HOME_LISTING_LIMIT = 3;

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "L";

type VerificationState = "verified" | "review" | "none";

/* ------------------------------- Card ------------------------------- */
/** A listing card: the same look as the cards on the rental dashboard */
const ListingCard = ({
  item,
  width,
  onPress,
}: {
  item: Listing;
  width: number;
  onPress: () => void;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const sc = makeStatusColors(t)[item.status];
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
            <Feather name="home" size={28} color={ORANGE} />
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.cardLocRow}>
          <Feather name="map-pin" size={11} color={ORANGE} />
          <Text style={styles.cardLoc} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        <Text style={styles.cardPrice} numberOfLines={1}>
          {item.price.replace("/year", "")}
          <Text style={styles.cardUnit}>/year</Text>
        </Text>
        <View style={[styles.statusPill, { backgroundColor: sc.bg }]}>
          <Text style={[styles.statusText, { color: sc.text }]}>
            {item.status}
          </Text>
        </View>
      </View>
    </Pressable>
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
  const gridWidth = (width - SIDE * 2 - GAP) / 2;
  const bannerWidth = width - SIDE * 2;

  // adverts: Rentals opens its page inside this dashboard, route slides open their page
  const onBannerAction = (a: BannerAction, slideId: string) => {
    if (slideId === "rentals")
      router.navigate("/landlarddashboard/rentals" as Href);
    else if (a.type === "route") router.push(a.href as Href);
  };

  const profile = useUserStore((s) => s.profile);
  const unreadQuery = useUnreadNotificationCount();
  const unreadNotifications = unreadQuery.data ?? 0;
  const [showCalendar, setShowCalendar] = useState(false);
  const {
    data,
    isLoading,
    isError,
    refetch: refetchProperties,
    isRefetching,
  } = useMyProperties();
  const inspections = useLandlordInspections();
  const recentInspections = (inspections.data ?? []).slice(0, 3);

  const listings: Listing[] = (data ?? [])
    .slice(0, HOME_LISTING_LIMIT)
    .map((p) => ({
      id: p._id,
      title: p.title,
      location: [p.streetAddress, p.city].filter(Boolean).join(", "),
      price: formatPrice(p.rent),
      // newer listings send "status", older ones "availability"
      status: availabilityToStatus(p.status ?? p.availability),
      image: firstImage(p.gallery) ?? "",
    }));

  const name = profile?.fullName?.trim() || "Landlord";
  const avatar = firstImage(profile?.image);

  // Is this landlord's verification approved, still in review, or not started?
  const { status, refetch } = useLandlordVerification();
  const verification: VerificationState =
    status === "verified"
      ? "verified"
      : status === "review"
        ? "review"
        : "none";

  useFocusEffect(
    useCallback(() => {
      refetch(); // pick up an admin approval when the screen opens
    }, [refetch]),
  );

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
              onPress={() =>
                router.navigate("/landlarddashboard/profile" as Href)
              }
              style={styles.avatarRing}
              accessibilityLabel="Open profile"
            >
              {avatar ? (
                <Image
                  source={{ uri: avatar }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarImg, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                </View>
              )}
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.welcomeSmall}>Welcome back 👋</Text>
              <View style={styles.nameRow}>
                <Text style={styles.welcomeName} numberOfLines={1}>
                  {name}
                </Text>
                {verification === "verified" && (
                  <Feather name="check-circle" size={14} color={t.blue} />
                )}
              </View>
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
            VERIFIED HOMES. HAPPY TENANTS.
          </Text>
          <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
            Manage Your <Text style={{ color: ORANGE }}>Properties</Text>
          </Text>

          {/* upload + calendar */}
          <View style={styles.locRow}>
            <Pressable
              style={({ pressed }) => [
                styles.uploadBtn,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() =>
                guardUpload(status, () =>
                  router.push("/landlarddashboard/upload" as Href),
                )
              }
            >
              <Feather name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.uploadBtnText}>Upload property</Text>
            </Pressable>
            <Pressable
              style={styles.heartBtn}
              onPress={() => setShowCalendar(true)}
              accessibilityLabel="Calendar"
            >
              <Feather name="calendar" size={18} color={ink} />
            </Pressable>
          </View>
        </LinearGradient>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching && !isLoading}
              onRefresh={() => {
                refetchProperties();
                inspections.refetch();
                refetch();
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

          {/* Verification banner */}
          {verification === "verified" && (
            <View style={styles.banner}>
              <View
                style={[styles.bannerIcon, { backgroundColor: t.greenSoft }]}
              >
                <Feather name="shield" size={17} color={t.green} />
              </View>
              <Text style={styles.bannerText}>
                Verified account{" "}
                <Text style={styles.bannerDim}>· Trusted by Ridify</Text>
              </Text>
            </View>
          )}
          {verification === "review" && (
            <View style={styles.banner}>
              <View
                style={[
                  styles.bannerIcon,
                  { backgroundColor: "rgba(255,133,0,0.18)" },
                ]}
              >
                <Feather name="clock" size={17} color={ORANGE} />
              </View>
              <Text style={styles.bannerText}>
                Verification in review{" "}
                <Text style={styles.bannerDim}>· Usually 24–48 hours</Text>
              </Text>
            </View>
          )}
          {verification === "none" && (
            <View style={styles.banner}>
              <View
                style={[
                  styles.bannerIcon,
                  { backgroundColor: "rgba(255,133,0,0.18)" },
                ]}
              >
                <Feather name="shield" size={17} color={ORANGE} />
              </View>
              <Text style={styles.bannerText}>
                Get verified{" "}
                <Text style={styles.bannerDim}>· Earn a trusted badge</Text>
              </Text>
              <Pressable
                hitSlop={10}
                onPress={() =>
                  router.push("/landlord/personalinformation" as Href)
                }
              >
                <Text style={styles.sectionLink}>Verify</Text>
              </Pressable>
            </View>
          )}

          {/* Inspection requests */}
          <View style={styles.sectionHead}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Text style={styles.sectionTitle}>Inspection requests</Text>
              {(inspections.data?.length ?? 0) > 0 && (
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>
                    {inspections.data?.length}
                  </Text>
                </View>
              )}
            </View>
            {(inspections.data?.length ?? 0) > 0 && (
              <Pressable
                hitSlop={10}
                onPress={() => router.push("/inspection-requests" as Href)}
              >
                <Text style={styles.sectionLink}>View all</Text>
              </Pressable>
            )}
          </View>

          {inspections.isLoading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : inspections.isError ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="wifi-off" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>
                Couldn’t load inspection requests
              </Text>
              <Pressable
                style={styles.retry}
                onPress={() => inspections.refetch()}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : recentInspections.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="calendar" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>No inspection requests</Text>
              <Text style={styles.emptySub}>
                When someone asks to inspect a property, it will show up here.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {recentInspections.map((item) => (
                <InspectionCard
                  key={item._id}
                  item={item}
                  mode="landlord"
                  onPress={() =>
                    router.push(`/inspection-requests/${item._id}` as Href)
                  }
                />
              ))}
            </View>
          )}

          {/* My listings */}
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>My listings</Text>
            <Pressable
              hitSlop={10}
              onPress={() =>
                router.navigate("/landlarddashboard/listings" as Href)
              }
            >
              <Text style={styles.sectionLink}>View all</Text>
            </Pressable>
          </View>

          {isLoading ? (
            <View style={styles.center}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : isError ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="wifi-off" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>Couldn’t load your listings</Text>
              <Pressable
                style={styles.retry}
                onPress={() => refetchProperties()}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : listings.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="home" size={24} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>No listings yet</Text>
              <Text style={styles.emptySub}>
                Tap “Upload property” to add your first listing.
              </Text>
            </View>
          ) : (
            <View style={styles.grid}>
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  item={listing}
                  width={gridWidth}
                  onPress={() =>
                    router.push({
                      pathname: "/property/mine/[id]",
                      params: { id: listing.id },
                    } as unknown as Href)
                  }
                />
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <CalendarModal
        visible={showCalendar}
        onClose={() => setShowCalendar(false)}
      />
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
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 1,
    },
    welcomeName: {
      flexShrink: 1,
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

    locRow: { flexDirection: "row", alignItems: "center", gap: 10 },
    uploadBtn: {
      flex: 1,
      height: 52,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: ORANGE,
    },
    uploadBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: "#FFFFFF",
    },
    heartBtn: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.isDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.10)" : "#FFFFFF",
    },

    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      marginTop: 18,
      borderRadius: 18,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    bannerIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    bannerText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },
    bannerWrap: { marginTop: 0 },
    bannerDim: { fontFamily: "PlusJakartaSans-Regular", color: t.muted },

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

    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
    card: {
      borderRadius: 22,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.03,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
      elevation: t.isDark ? 0 : 1,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      overflow: "hidden",
    },
    cardImageBox: { height: 128, backgroundColor: t.w(0.08) },
    cardImage: { width: "100%", height: "100%" },
    cardImageFallback: { alignItems: "center", justifyContent: "center" },
    cardBody: { padding: 12, gap: 4 },
    cardName: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      lineHeight: 19,
      color: t.text,
      minHeight: 38,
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
      fontSize: 16,
      color: t.text,
    },
    cardUnit: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    statusPill: {
      alignSelf: "flex-start",
      marginTop: 4,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
    },
    statusText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },

    center: {
      alignItems: "center",
      paddingVertical: 36,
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
      textAlign: "center",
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
    countPill: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    countPillText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11.5,
      color: "#FFFFFF",
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
  });
