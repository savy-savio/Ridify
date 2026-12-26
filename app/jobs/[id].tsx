import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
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
import {
  jobToListing,
  useOneJob,
  useServerListings,
} from "../../lib/api/queries/job";
import { useListings } from "../context/listingscontext";

const CATEGORY_LABELS: Record<string, string> = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  painting: "Painting",
  hvac: "HVAC",
  carpentry: "Carpentry",
  cleaning: "Cleaning",
  culinary: "Culinary",
  security: "Security",
};

const ENGAGEMENT_LABELS: Record<string, string> = {
  gig: "Gig",
  contract: "Contract",
  "part-time": "Part-time",
  "full-time": "Full-time",
};

// Must match your my-listings file name inside app/jobs/
// (mylistings.tsx -> '/jobs/mylistings', my-listings.tsx -> '/jobs/my-listings')
const MY_LISTINGS_ROUTE = "/jobs/mylistings";

const HERO_HEIGHT = 290;

const formatNaira = (digits: string) =>
  digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const timeAgo = (timestamp: number) => {
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
};

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const ListingDetails = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { id, fromPublish } = useLocalSearchParams<{
    id: string;
    fromPublish?: string;
  }>();
  const { getListing } = useListings();
  const { listings: serverListings } = useServerListings();
  // jobs posted through the server are not stored on the phone
  const base = getListing(id) ?? serverListings.find((l) => l.id === id);
  // the full job and its poster: GET /api/v1/hr/getByJobId/{jobId}
  const detail = useOneJob(/^[a-f0-9]{24}$/i.test(id ?? "") ? id : undefined);
  const job = detail.data?.data;
  const jobPoster = detail.data?.poster;
  let listing = base;
  if (job) {
    const full = jobToListing(job, jobPoster?.fullName || "Employer");
    listing = {
      ...full,
      createdAt: job.createdAt
        ? full.createdAt
        : (base?.createdAt ?? full.createdAt),
      poster: {
        ...full.poster,
        role: jobPoster?.role === "artisan" ? "Artisan" : "Employer",
      },
    };
  }

  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const heroHeight = HERO_HEIGHT;

  const [saved, setSaved] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);

  const handleBack = () => {
    if (fromPublish) {
      router.replace(MY_LISTINGS_ROUTE as Href);
    } else {
      router.back();
    }
  };

  if (!listing && detail.isLoading) {
    return (
      <View style={styles.container}>
        <AuthBackground />
        <ActivityIndicator style={{ flex: 1 }} color={AUTH.orange} />
      </View>
    );
  }

  // Listing not found (e.g. sample cards that aren't real listings)
  if (!listing) {
    return (
      <View style={styles.container}>
        <StatusBar
          style={t.statusBar}
          backgroundColor={t.bgTop}
          translucent={false}
        />
        <AuthBackground />
        <SafeAreaView style={styles.notFoundContainer}>
          <Pressable style={styles.notFoundBack} onPress={handleBack}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={styles.notFoundBody}>
            <View style={styles.notFoundIcon}>
              <Feather name="search" size={24} color={AUTH.orange} />
            </View>
            <Text style={styles.notFoundTitle}>Listing not found</Text>
            <Text style={styles.notFoundText}>
              This listing may have been removed or isn’t available anymore.
            </Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  const isVacancy = listing.listingType === "vacancy";
  const categoryLabel = CATEGORY_LABELS[listing.category] ?? listing.category;
  const engagementLabel =
    ENGAGEMENT_LABELS[listing.engagement] ?? listing.engagement;
  const rateText = listing.rate
    ? `₦${formatNaira(listing.rate)}${listing.rateUnit}`
    : "On request";
  const ownerName = listing.clientName || listing.poster.name;

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${listing.title} · ${rateText} · ${listing.city} — on Ridify`,
      });
    } catch {
      // user dismissed or share failed
    }
  };

  const handlePhotoScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setPhotoIndex(index);
  };

  const stats = [
    { icon: "credit-card" as const, value: rateText, label: "Rate" },
    { icon: "briefcase" as const, value: engagementLabel, label: "Type" },
    { icon: "map-pin" as const, value: listing.city, label: "City" },
  ].filter((stat) => stat.value !== "—");

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* Hero */}
        <View style={{ height: heroHeight, overflow: "hidden" }}>
          {listing.photos.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handlePhotoScroll}
            >
              {listing.photos.map((uri) => (
                <Image
                  key={uri}
                  source={{ uri }}
                  style={{ width, height: heroHeight }}
                  resizeMode="contain"
                />
              ))}
            </ScrollView>
          ) : (
            <View style={[styles.heroPlaceholder, { height: heroHeight }]}>
              <Feather name="briefcase" size={40} color={AUTH.orange} />
            </View>
          )}

          {/* Overlay buttons */}
          <View
            style={[styles.heroActions, { top: 12 }]}
            pointerEvents="box-none"
          >
            <Pressable style={styles.heroButton} onPress={handleBack}>
              <Feather name="chevron-left" size={22} color={"#FFFFFF"} />
            </Pressable>

            <View style={styles.heroRight}>
              <Pressable
                style={styles.heroButton}
                onPress={() => setSaved((prev) => !prev)}
              >
                <Feather
                  name="bookmark"
                  size={18}
                  color={saved ? AUTH.orange : "#FFFFFF"}
                />
              </Pressable>
              <Pressable style={styles.heroButton} onPress={handleShare}>
                <Feather name="share-2" size={18} color={"#FFFFFF"} />
              </Pressable>
            </View>
          </View>

          {/* Photo dots */}
          {listing.photos.length > 1 && (
            <View style={styles.dotsRow} pointerEvents="none">
              {listing.photos.map((uri, index) => (
                <View
                  key={uri}
                  style={[styles.dot, index === photoIndex && styles.dotActive]}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.body}>
          {/* Category + title */}
          <View style={styles.categoryPill}>
            <Text style={styles.categoryPillText}>{categoryLabel}</Text>
          </View>
          <Text style={styles.title}>{listing.title}</Text>
          <Text style={styles.owner}>{ownerName}</Text>

          {/* Stats */}
          <View style={styles.statsRow}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statCard}>
                <View style={styles.statIcon}>
                  <Feather name={stat.icon} size={16} color={AUTH.orange} />
                </View>
                <Text style={styles.statValue} numberOfLines={1}>
                  {stat.value}
                </Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          {/* About */}
          <Text style={styles.sectionHeading}>
            {isVacancy ? "About this job" : "About this service"}
          </Text>
          <Text
            style={[
              styles.aboutText,
              !listing.description && styles.aboutTextMuted,
            ]}
          >
            {listing.description || "No description added."}
          </Text>

          {/* What's included */}
          {listing.included.length > 0 && (
            <>
              <Text style={styles.sectionHeading}>What’s included</Text>
              <View style={styles.includedList}>
                {listing.included.map((item, index) => (
                  <View key={`${item}-${index}`} style={styles.includedRow}>
                    <View style={styles.checkCircle}>
                      <Feather name="check" size={13} color={t.green} />
                    </View>
                    <Text style={styles.includedText}>{item}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Posted by */}
          <Text style={styles.sectionHeading}>Posted by</Text>
          <View style={styles.posterCard}>
            <View style={styles.avatar}>
              {jobPoster?.image ? (
                <Image
                  source={{ uri: jobPoster.image }}
                  style={StyleSheet.absoluteFill}
                />
              ) : (
                <Text style={styles.avatarText}>
                  {getInitials(listing.poster.name)}
                </Text>
              )}
            </View>

            <View style={styles.posterInfo}>
              <View style={styles.posterNameRow}>
                <Text style={styles.posterName} numberOfLines={1}>
                  {listing.poster.name}
                </Text>
                {listing.poster.verified && (
                  <View style={styles.verifiedChip}>
                    <Feather name="shield" size={12} color={t.blue} />
                  </View>
                )}
              </View>
              <Text style={styles.posterRole}>{listing.poster.role}</Text>
            </View>

            {typeof listing.poster.rating === "number" && (
              <View style={styles.ratingRow}>
                <Feather name="star" size={14} color={AUTH.orange} />
                <Text style={styles.ratingText}>
                  {listing.poster.rating.toFixed(1)}
                </Text>
              </View>
            )}
          </View>

          {/* Posted time */}
          <View style={styles.postedRow}>
            <Feather name="clock" size={13} color={t.muted} />
            <Text style={styles.postedText}>
              Posted {timeAgo(listing.createdAt)}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={styles.footerButton}
          onPress={() => router.replace(MY_LISTINGS_ROUTE as Href)}
        >
          <Feather name="list" size={18} color="#FFFFFF" />
          <Text style={styles.footerButtonText}>Back to my listings</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default ListingDetails;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.bg,
    },
    heroPlaceholder: {
      backgroundColor: t.card,
      justifyContent: "center",
      alignItems: "center",
    },
    heroActions: {
      position: "absolute",
      left: 20,
      right: 20,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    heroRight: {
      flexDirection: "row",
      gap: 10,
    },
    heroButton: {
      borderColor: t.w(0.18),
      borderWidth: 1,
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(17,23,38,0.6)",
      justifyContent: "center",
      alignItems: "center",
    },
    dotsRow: {
      position: "absolute",
      bottom: 12,
      left: 0,
      right: 0,
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: t.w(0.55),
    },
    dotActive: {
      width: 18,
      backgroundColor: AUTH.orange,
    },
    body: {
      paddingHorizontal: 20,
      paddingTop: 18,
    },
    categoryPill: {
      alignSelf: "flex-start",
      backgroundColor: "rgba(255,133,0,0.18)",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
      marginBottom: 12,
    },
    categoryPillText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.accentText,
      letterSpacing: 0.5,
      textTransform: "uppercase",
    },
    title: {
      fontSize: 26,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 4,
    },
    owner: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      marginBottom: 20,
    },
    statsRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 26,
    },
    statCard: {
      flex: 1,
      backgroundColor: t.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      paddingVertical: 14,
      paddingHorizontal: 14,
    },
    statIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    statValue: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 2,
    },
    statLabel: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    sectionHeading: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 12,
    },
    aboutText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.w(0.75),
      lineHeight: 20,
      marginBottom: 24,
    },
    aboutTextMuted: {
      color: t.w(0.35),
    },
    includedList: {
      gap: 12,
      marginBottom: 26,
    },
    includedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    checkCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.greenSoft,
      justifyContent: "center",
      alignItems: "center",
    },
    includedText: {
      flex: 1,
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.text,
    },
    posterCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.card,
      borderRadius: 30,
      borderWidth: 1,
      borderColor: t.cardBorder,
      paddingVertical: 14,
      paddingHorizontal: 14,
      marginBottom: 18,
    },
    avatar: {
      overflow: "hidden",
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: AUTH.orange,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarText: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
    },
    posterInfo: {
      flex: 1,
    },
    posterNameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    posterName: {
      flexShrink: 1,
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    verifiedChip: {
      backgroundColor: t.blueSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    posterRole: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      marginTop: 2,
    },
    ratingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginRight: 4,
    },
    ratingText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    postedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    postedText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: t.bgA(0.94),
      borderTopWidth: 1,
      borderTopColor: t.cardBorder,
    },
    footerButton: {
      height: 54,
      borderRadius: 27,
      backgroundColor: AUTH.orange,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },
    footerButtonText: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: "#FFFFFF",
    },
    notFoundContainer: {
      flex: 1,
      backgroundColor: "transparent",
      paddingHorizontal: 20,
    },
    notFoundBack: {
      backgroundColor: t.card,
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 8,
    },
    notFoundBody: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      paddingBottom: 80,
    },
    notFoundIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 4,
    },
    notFoundTitle: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    notFoundText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      textAlign: "center",
      lineHeight: 19,
    },
  });
