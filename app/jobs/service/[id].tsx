import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { PropertyMediaCarousel } from "../../../components/property/media-carousel";
import { getErrorMessage } from "../../../lib/api/client";
import { useUserDashboard } from "../../../lib/api/queries/userProperties";
import type { DashboardArtisan } from "../../../lib/api/types";
import {
  allImages,
  allVideos,
  firstImage,
  playableVideo,
} from "../../../lib/image";
import { useUserStore } from "../../../store/user-store";

const HERO_HEIGHT = 320;

const formatNaira = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0
    ? `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`
    : "On request";
};

const cap = (s?: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

// how the rate is charged: value from the server -> short unit and stat label
const RATE_UNIT: Record<string, string> = {
  hourly: "/hour",
  daily: "/day",
  monthly: "/month",
  perjob: "/job",
  fixed: " fixed",
};
const RATE_LABEL: Record<string, string> = {
  hourly: "Per hour",
  daily: "Per day",
  monthly: "Per month",
  perjob: "Per job",
  fixed: "Fixed price",
};

const posted = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-NG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

const ArtisanServiceDetails = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const {
    id,
    name,
    trade,
    location: locationParam,
    image,
  } = useLocalSearchParams<{
    id: string;
    name?: string;
    trade?: string;
    location?: string;
    image?: string;
  }>();
  const dashboard = useUserDashboard();
  const myId = useUserStore((s) => s.profile?.id);

  // full service details come from the dashboard when this artisan is in it.
  // When opened from "Browse by category" the list only sends name, photo and
  // trade, so fall back to those and show the profile with what we have.
  const fromDashboard = (dashboard.data?.artisans ?? []).find(
    (s) => s._id === id,
  );
  const service: DashboardArtisan | undefined =
    fromDashboard ??
    (name
      ? {
          _id: id,
          service: name,
          category: trade || undefined,
          cityState: locationParam || undefined,
          photos: image ? [image] : undefined,
        }
      : undefined);

  if (!service) {
    return (
      <View style={[styles.notFound, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar
          style={t.statusBar}
          backgroundColor={t.bgTop}
          translucent={false}
        />
        <AuthBackground />
        {dashboard.isLoading ? (
          <>
            <ActivityIndicator color={AUTH.orange} />
            <Text style={styles.notFoundTitle}>Loading artisan…</Text>
          </>
        ) : (
          <>
            <Feather
              name={dashboard.isError ? "wifi-off" : "tool"}
              size={28}
              color={t.muted}
            />
            <Text style={styles.notFoundTitle}>
              {dashboard.isError
                ? "Couldn’t load this artisan"
                : "Artisan not found"}
            </Text>
            {dashboard.isError && (
              <Text style={styles.metaText}>
                {getErrorMessage(dashboard.error)}
              </Text>
            )}
            {dashboard.isError && (
              <Pressable
                style={styles.notFoundButton}
                onPress={() => dashboard.refetch()}
              >
                <Text style={styles.notFoundButtonText}>Try again</Text>
              </Pressable>
            )}
            <Pressable
              style={styles.notFoundButton}
              onPress={() => router.back()}
            >
              <Text style={styles.notFoundButtonText}>Go back</Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const isMine = !!myId && service.artisanId === myId;
  const images = allImages(service.photos);
  const videos = allVideos(service.video).map(playableVideo);
  const hasMedia = images.length + videos.length > 0;

  const rateKey = String(service.rateType ?? "").toLowerCase();
  const price = formatNaira(service.rate);
  const location = [service.area, service.cityState].filter(Boolean).join(", ");
  const included = service.whatsIncluded ?? [];
  const available = (service.availability ?? "").toLowerCase();
  const isAvailable = available === "available";

  const handleShare = () => {
    Share.share({
      message: `${service.service} · ${location} · ${price}${RATE_UNIT[rateKey] ?? ""} — on Ridify`,
    }).catch(() => {});
  };

  // opens the chat screen (one conversation per artisan)
  const handleChat = () =>
    router.push({
      pathname: "/chats/[id]",
      params: {
        id: service.artisanId ?? service._id,
        name: service.artisanName || service.service,
        context: [service.category, service.cityState]
          .filter(Boolean)
          .join(" · "),
      },
    } as Href);

  const handleRequest = () =>
    router.push({
      pathname: "/jobs/request" as any,
      params: {
        artisanId: service._id, // the request endpoint wants the SERVICE id
        name: service.service,
        trade: service.category ?? service.service,
        location: service.cityState ?? "",
        image: firstImage(service.photos) ?? "",
      },
    });

  // only show the facts the server actually sent
  const stats = [
    price !== "On request" && {
      icon: "cash" as IconName,
      value: price,
      label: RATE_LABEL[rateKey] ?? "Rate",
    },
    !!service.engagement && {
      icon: "briefcase-outline" as IconName,
      value: cap(service.engagement),
      label: "Engagement",
    },
    !!service.area && {
      icon: "map-marker-outline" as IconName,
      value: service.area,
      label: "Area covered",
    },
  ].filter(Boolean) as { icon: IconName; value: string; label: string }[];

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="light" translucent backgroundColor="transparent" />
      <AuthBackground />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Photos and video in one carousel (tap one to see it full screen) */}
        {hasMedia ? (
          <PropertyMediaCarousel
            images={images}
            videos={videos}
            height={HERO_HEIGHT}
            fullscreen
            // sits just left of the share button (40 + 20 margin + 10 gap)
            expandRight={70}
          />
        ) : (
          <View style={[styles.heroFallback, { height: HERO_HEIGHT }]}>
            <Feather name="tool" size={40} color={t.w(0.35)} />
            <Text style={styles.metaText}>No photos uploaded</Text>
          </View>
        )}

        {/* Details */}
        <View style={styles.body}>
          <View style={styles.badgesRow}>
            {!!service.category && (
              <View style={styles.typePill}>
                <Text style={styles.typeText}>{service.category}</Text>
              </View>
            )}
            {!!available && (
              <View
                style={[
                  styles.statusPill,
                  !isAvailable && styles.statusPillOff,
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    !isAvailable && styles.statusDotOff,
                  ]}
                />
                <Text
                  style={[
                    styles.statusText,
                    !isAvailable && styles.statusTextOff,
                  ]}
                >
                  {isAvailable ? "Available" : "Not available"}
                </Text>
              </View>
            )}
            {isMine && (
              <View style={styles.typePill}>
                <Text style={styles.typeText}>Your service</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{service.service}</Text>

          {!!location && (
            <View style={styles.metaRow}>
              <Feather name="map-pin" size={13} color={t.muted} />
              <Text style={styles.metaText}>{location}</Text>
            </View>
          )}

          {/* Stats */}
          {stats.length > 0 && (
            <View style={styles.statsRow}>
              {stats.map((s) => (
                <View key={s.label} style={styles.statCard}>
                  <View style={styles.statIcon}>
                    <MaterialCommunityIcons
                      name={s.icon}
                      size={18}
                      color={AUTH.orange}
                    />
                  </View>
                  <Text style={styles.statValue} numberOfLines={1}>
                    {s.value}
                  </Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          )}

          {/* About */}
          {!!service.description && (
            <>
              <Text style={styles.sectionTitle}>About this service</Text>
              <Text style={styles.description}>{service.description}</Text>
            </>
          )}

          {/* What's included */}
          {included.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
                What’s included
              </Text>
              <View style={styles.amenitiesGrid}>
                {included.map((item, i) => (
                  <View key={`${item}-${i}`} style={styles.amenityPill}>
                    <Feather name="check" size={14} color={t.green} />
                    <Text style={styles.amenityText}>{item}</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          {!!posted(service.createdAt) && (
            <Text style={[styles.metaText, { marginTop: 22 }]}>
              Posted {posted(service.createdAt)}
            </Text>
          )}

          {/* Chat with the artisan (not shown on your own service) */}
          {!isMine && (
            <Pressable
              style={({ pressed }) => [
                styles.chatButton,
                pressed && { opacity: 0.85 },
              ]}
              onPress={handleChat}
            >
              <Feather name="message-circle" size={18} color={AUTH.orange} />
              <Text style={styles.chatText}>Chat this artisan</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>

      {/* Floating top buttons (stay visible while scrolling) */}
      <View
        style={[styles.topBar, { top: insets.top + 8 }]}
        pointerEvents="box-none"
      >
        <Pressable style={styles.circleButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={20} color={"#FFFFFF"} />
        </Pressable>
        <View style={styles.topRight}>
          <Pressable style={styles.circleButton} onPress={handleShare}>
            <Feather name="share-2" size={17} color={"#FFFFFF"} />
          </Pressable>
        </View>
      </View>

      {/* Fixed bottom bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <View>
          <Text style={styles.priceLabel}>Rate</Text>
          <Text style={styles.price}>
            {price}
            {price !== "On request" && (
              <Text style={styles.priceUnit}>{RATE_UNIT[rateKey] ?? ""}</Text>
            )}
          </Text>
        </View>

        {isMine ? (
          <View style={styles.mineTag}>
            <Feather name="user-check" size={16} color={t.text} />
            <Text style={styles.mineText}>Your service</Text>
          </View>
        ) : (
          <Pressable style={styles.bookButton} onPress={handleRequest}>
            <Feather name="send" size={16} color="#FFFFFF" />
            <Text style={styles.bookText}>Request this artisan</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

export default ArtisanServiceDetails;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    scrollContent: { paddingBottom: 24 },

    notFound: {
      flex: 1,
      backgroundColor: t.bg,
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    notFoundTitle: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    notFoundButton: {
      marginTop: 8,
      height: 44,
      paddingHorizontal: 24,
      borderRadius: 22,
      backgroundColor: t.btn,
      justifyContent: "center",
    },
    notFoundButtonText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.onBtn,
    },

    heroFallback: {
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: t.w(0.06),
    },

    topBar: {
      position: "absolute",
      left: 20,
      right: 20,
      flexDirection: "row",
      justifyContent: "space-between",
    },
    topRight: { flexDirection: "row", gap: 10 },
    circleButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(17,23,38,0.6)",
      borderWidth: 1,
      borderColor: t.w(0.18),
      justifyContent: "center",
      alignItems: "center",
    },

    /* Body */
    body: { paddingHorizontal: 20, paddingTop: 6 },
    badgesRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginBottom: 10,
      marginTop: 14,
    },
    typePill: {
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 5,
      justifyContent: "center",
    },
    typeText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.greenSoft,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    statusPillOff: { backgroundColor: "rgba(255,133,0,0.14)" },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: t.green,
    },
    statusDotOff: { backgroundColor: AUTH.orange },
    statusText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.green,
    },
    statusTextOff: { color: AUTH.orange },

    title: {
      fontSize: 24,
      lineHeight: 30,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 8,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginBottom: 6,
    },
    metaText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },

    statsRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 16,
      marginBottom: 24,
    },
    statCard: {
      flex: 1,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      padding: 14,
      gap: 2,
    },
    statIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    statValue: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    statLabel: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },

    sectionTitle: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 8,
    },
    description: {
      fontSize: 14,
      lineHeight: 22,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.w(0.75),
    },

    amenitiesGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    amenityPill: {
      width: "48.5%",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    amenityText: {
      flex: 1,
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },

    /* Chat button (under "Posted") */
    chatButton: {
      marginTop: 18,
      height: 50,
      borderRadius: 25,
      borderWidth: 1.5,
      borderColor: AUTH.orange,
      backgroundColor: "rgba(255,133,0,0.10)",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    chatText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: AUTH.orange,
    },

    /* Fixed bottom bar */
    bottomBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: t.bgA(0.94),
      borderTopWidth: 1,
      borderTopColor: t.cardBorder,
    },
    priceLabel: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    price: { fontSize: 20, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    priceUnit: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    bookButton: {
      height: 50,
      paddingHorizontal: 24,
      borderRadius: 25,
      backgroundColor: AUTH.orange,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    bookText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: "#FFFFFF",
    },
    mineTag: {
      height: 50,
      paddingHorizontal: 20,
      borderRadius: 25,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    mineText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
  });
