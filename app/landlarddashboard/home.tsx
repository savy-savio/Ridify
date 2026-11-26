import { Feather } from "@expo/vector-icons";
import { Href, router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { availabilityToStatus, PropertyStatus } from "../../lib/api/landlord";
import { useLandlordVerification } from "../../lib/api/queries/landlord";
import { useMyProperties } from "../../lib/api/queries/property";
import { guardUpload } from "../../lib/upload-gate";
import { useUnreadNotificationCount } from "../../lib/api/queries/notification";
import { useUserStore } from "../../store/user-store";
import CalendarModal from "./calendarmodal";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'
import { firstImage } from "../../lib/image";
import { useLandlordInspections } from "../../lib/api/queries/inspection";
import { InspectionCard } from "../../components/inspection/inspection-ui";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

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
const makeStatusColors = (t: AppTheme): Record<PropertyStatus, { bg: string; text: string }> => ({
  Available: { bg: t.greenSoft, text: t.green },
  Rented: { bg: "rgba(255,133,0,0.18)", text: t.accentText },
  Sold: { bg: t.blueSoft, text: t.blue },
  Unavailable: { bg: t.w(0.10), text: t.w(0.65) },
});

// Listings shown on the home screen (the rest are on the Listings tab)
const HOME_LISTING_LIMIT = 3;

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
    .join("") || "L";

type VerificationState = "verified" | "review" | "none";

/* ------------------------------- Screen ------------------------------- */
const Home = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const profile = useUserStore((s) => s.profile);
  const unreadNotifications = useUnreadNotificationCount().data ?? 0;
  const [showCalendar, setShowCalendar] = useState(false);
  const { data, isLoading, isError } = useMyProperties();
  const inspections = useLandlordInspections();
  const recentInspections = (inspections.data ?? []).slice(0, 3);

  const listings: Listing[] = (data ?? []).slice(0, HOME_LISTING_LIMIT).map((p) => ({
    id: p._id,
    title: p.title,
    location: [p.streetAddress, p.city].filter(Boolean).join(", "),
    price: formatPrice(p.rent),
    // newer listings send "status", older ones "availability"
    status: availabilityToStatus(p.status ?? p.availability),
    image: firstImage(p.gallery) ?? "",
  }));

  const name = profile?.fullName || "Landlord";

  // Is this landlord's verification approved, still in review, or not started?
  const { status, refetch } = useLandlordVerification();
  const verification: VerificationState =
    status === "verified" ? "verified" : status === "review" ? "review" : "none";

  useFocusEffect(
    useCallback(() => {
      refetch(); // pick up an admin approval when the screen opens
    }, [refetch]),
  );

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Fixed at the top: name, notifications, upload and calendar */}
        <View style={styles.fixedTop}>
          {/* Header */}
          <View style={styles.header}>
            <Pressable
              style={styles.profileRow}
              onPress={() => router.navigate("/landlarddashboard/profile" as Href)}
            >
              {firstImage(profile?.image) ? (
                <Image source={{ uri: firstImage(profile?.image) }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.greeting}>{greeting()}</Text>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  {verification === "verified" && (
                    <Feather name="check-circle" size={14} color={t.blue} />
                  )}
                </View>
              </View>
            </Pressable>

            <Pressable
              style={styles.bellButton}
              onPress={() => router.push("/notifications" as Href)}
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

          {/* Actions */}
          <View style={styles.actionRow}>
            <Pressable
              style={({ pressed }) => [
                styles.uploadButton,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => guardUpload(status, () => router.push("/landlarddashboard/upload" as Href))}
            >
              <Feather name="plus" size={18} color="#FFFFFF" />
              <Text style={styles.uploadButtonText}>Upload property</Text>
            </Pressable>
            <Pressable
              style={styles.calendarButton}
              onPress={() => setShowCalendar(true)}
            >
              <Feather name="calendar" size={20} color={t.text} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Verification banner */}
          {verification === "verified" && (
            <View style={styles.banner}>
              <View style={[styles.bannerIcon, { backgroundColor: t.greenSoft }]}>
                <Feather name="shield" size={17} color={t.green} />
              </View>
              <Text style={styles.bannerText}>
                Verified account <Text style={styles.bannerDim}>· Trusted by Ridify</Text>
              </Text>
            </View>
          )}
          {verification === "review" && (
            <View style={styles.banner}>
              <View style={[styles.bannerIcon, { backgroundColor: "rgba(255,133,0,0.18)" }]}>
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
              <View style={[styles.bannerIcon, { backgroundColor: "rgba(255,133,0,0.18)" }]}>
                <Feather name="shield" size={17} color={ORANGE} />
              </View>
              <Text style={styles.bannerText}>
                Get verified <Text style={styles.bannerDim}>· Earn a trusted badge</Text>
              </Text>
              <Pressable
                hitSlop={10}
                onPress={() => router.push("/landlord/personalinformation" as Href)}
              >
                <Text style={styles.link}>Verify</Text>
              </Pressable>
            </View>
          )}

          {/* My listings */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My listings</Text>
            <Pressable
              hitSlop={10}
              onPress={() => router.navigate("/landlarddashboard/listings" as Href)}
            >
              <Text style={styles.link}>View all</Text>
            </Pressable>
          </View>

          {isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : isError ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Could not load your listings</Text>
              <Text style={styles.emptySub}>Pull down on the Listings tab to retry.</Text>
            </View>
          ) : listings.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Feather name="home" size={22} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>No listings yet</Text>
              <Text style={styles.emptySub}>
                Tap “Upload property” to add your first listing.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {listings.map((listing) => {
                const status = makeStatusColors(t)[listing.status];
                return (
                  <Pressable
                    key={listing.id}
                    style={styles.listingCard}
                    onPress={() =>
                      router.push({
                        pathname: "/property/mine/[id]",
                        params: { id: listing.id },
                      } as unknown as Href)
                    }
                  >
                    {listing.image ? (
                      <Image source={{ uri: listing.image }} style={styles.listingImage} />
                    ) : (
                      <View
                        style={[
                          styles.listingImage,
                          { alignItems: "center", justifyContent: "center" },
                        ]}
                      >
                        <Feather name="home" size={22} color={t.muted} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <View style={styles.listingTitleRow}>
                        <Text style={styles.listingTitle} numberOfLines={1}>
                          {listing.title}
                        </Text>
                      </View>
                      <View style={styles.locationRow}>
                        <Feather name="map-pin" size={11} color={t.muted} />
                        <Text style={styles.locationText} numberOfLines={1}>
                          {listing.location} · {listing.price}
                        </Text>
                      </View>
                      <View style={styles.listingFooter}>
                        <View style={[styles.statusPill, { backgroundColor: status.bg }]}>
                          <Text style={[styles.statusText, { color: status.text }]}>
                            {listing.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <Feather name="chevron-right" size={18} color={t.w(0.4)} />
                  </Pressable>
                );
              })}
            </View>
          )}

                    {/* Inspection requests */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Inspection requests</Text>
            {(inspections.data?.length ?? 0) > 0 && (
              <Pressable hitSlop={10} onPress={() => router.push("/inspection-requests" as Href)}>
                <Text style={styles.link}>View all</Text>
              </Pressable>
            )}
          </View>

          {inspections.isLoading ? (
            <View style={styles.emptyBox}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : inspections.isError ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Could not load inspection requests</Text>
              <Pressable hitSlop={10} onPress={() => inspections.refetch()}>
                <Text style={styles.link}>Try again</Text>
              </Pressable>
            </View>
          ) : recentInspections.length === 0 ? (
            <View style={styles.emptyBox}>
              <View style={styles.emptyIcon}>
                <Feather name="calendar" size={22} color={ORANGE} />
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
                  onPress={() => router.push(`/inspection-requests/${item._id}` as Href)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>

      <CalendarModal visible={showCalendar} onClose={() => setShowCalendar(false)} />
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
  scrollContent: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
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
  avatarText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 16,
    color: t.accentText,
  },
  greeting: {
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  name: {
    flexShrink: 1,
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
  bellBadgeText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 9,
    color: "#FFFFFF",
  },

  actionRow: { flexDirection: "row", gap: 12 },
  uploadButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  uploadButtonText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  calendarButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },

  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginBottom: 26,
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
  bannerDim: { fontFamily: "PlusJakartaSans-Regular", color: t.muted },
  link: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    color: t.accentText,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
    color: t.text,
  },

  list: { gap: 12, marginBottom: 28 },
  listingCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  listingImage: { width: 76, height: 76, borderRadius: 16 },
  listingTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  listingTitle: {
    flexShrink: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 14,
    color: t.text,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5 },
  locationText: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 11,
    color: t.muted,
  },
  listingFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 9,
  },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },

  emptyBox: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 24,
    marginBottom: 28,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  emptyTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
    textAlign: "center",
  },
  emptySub: {
    marginTop: 6,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    lineHeight: 18,
    color: t.muted,
    textAlign: "center",
  },
});