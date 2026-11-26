import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import OpenJobsSection from "../../components/jobs/open-jobs-section";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

/* ------------------------------- Jobs ------------------------------- */
interface FeaturedJob {
  id: string;
  category: string;
  title: string;
  location: string;
  pay: string;
  employmentType: string;
  image: string;
  verified: boolean;
}

const FEATURED_JOBS: FeaturedJob[] = [];

interface LatestJob {
  id: string;
  category: string;
  title: string;
  employer: string;
  location: string;
  pay: string;
  postedAgo: string;
  image: string;
  verified: boolean;
}

const LATEST_JOBS: LatestJob[] = [];

/* ------------------------------- Screen ------------------------------- */
const Jobs = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [artisanQuery, setArtisanQuery] = useState("");

  // open the artisan results for a city or state
  const searchArtisans = () => {
    const q = artisanQuery.trim();
    if (q.length < 2) return;
    router.push({ pathname: "/jobs/category/[id]", params: { id: "all", q } });
  };

  const toggleSaved = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Fixed title */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Jobs</Text>
          <Text style={styles.headerSubtitle}>Find verified work near you</Text>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Find artisans by city or state */}
          <View style={styles.artisanSearch}>
            <Feather name="search" size={18} color={t.muted} />
            <TextInput
              style={styles.artisanSearchInput}
              placeholder="Find artisans in a city or state"
              placeholderTextColor={t.w(0.4)}
              selectionColor={ORANGE}
              value={artisanQuery}
              onChangeText={setArtisanQuery}
              onSubmitEditing={searchArtisans}
              returnKeyType="search"
              autoCorrect={false}
            />
            {artisanQuery.length > 0 && (
              <Pressable onPress={() => setArtisanQuery("")} hitSlop={10}>
                <Feather name="x-circle" size={18} color={t.muted} />
              </Pressable>
            )}
          </View>

          {/* Jobs I applied for */}
          <Pressable
            style={({ pressed }) => [styles.requestsRow, pressed && { opacity: 0.92 }]}
            onPress={() => router.push("/jobs/applications" as Href)}
          >
            <View style={styles.requestsIcon}>
              <Feather name="send" size={18} color={ORANGE} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.requestsTitle}>My applications</Text>
              <Text style={styles.requestsSub}>Jobs you have applied for</Text>
            </View>
            <Feather name="chevron-right" size={18} color={t.muted} />
          </Pressable>

          {/* Featured jobs */}
          {FEATURED_JOBS.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Featured jobs</Text>
                  <Text style={styles.sectionSubtitle}>From verified employers</Text>
                </View>
                <Pressable onPress={() => router.push("/jobs/featured")} hitSlop={10}>
                  <Text style={styles.seeAllText}>See all</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.featuredRow}
              >
                {FEATURED_JOBS.map((job) => (
                  <Pressable
                    key={job.id}
                    style={styles.featuredCard}
                    onPress={() => router.push(`/jobs/${job.id}`)}
                  >
                    <View style={styles.featuredImageWrapper}>
                      <Image source={{ uri: job.image }} style={styles.featuredImage} />
                      {job.verified && (
                        <View style={styles.verifiedBadge}>
                          <Feather name="check-circle" size={12} color={t.green} />
                          <Text style={styles.verifiedBadgeText}>Verified</Text>
                        </View>
                      )}
                    </View>
                    <View style={styles.featuredContent}>
                      <Text style={styles.featuredCategory}>{job.category}</Text>
                      <Text style={styles.featuredTitle} numberOfLines={1}>
                        {job.title}
                      </Text>
                      <View style={styles.locationRow}>
                        <Feather name="map-pin" size={12} color={t.muted} />
                        <Text style={styles.locationText}>{job.location}</Text>
                      </View>
                      <View style={styles.featuredFooter}>
                        <Text style={styles.featuredPay}>{job.pay}</Text>
                        <View style={styles.typePill}>
                          <Text style={styles.typePillText}>{job.employmentType}</Text>
                        </View>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          {/* Latest jobs (from GET /api/v1/hr/allJobs) */}
          <OpenJobsSection />
        </ScrollView>
      </SafeAreaView>
    </View>
  );
};

export default Jobs;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },

  header: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.06),
  },
  headerTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 28, color: t.text },
  headerSubtitle: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    color: t.muted,
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 28 },

  postWrapper: { marginBottom: 26 },
  postCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 22,
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
  postIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
  },
  postContent: { flex: 1 },
  postTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: "#FFFFFF" },
  postSubtitle: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: "#FFFFFF",
  },
  myListingsButton: {
    alignSelf: "flex-end",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  myListingsText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.accentText },
  requestsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginBottom: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.w(0.1),
    backgroundColor: t.w(0.04),
  },
  requestsIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.14)",
  },
  requestsTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
  requestsSub: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },

  sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
  sectionSubtitle: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 14,
  },
  seeAllText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.accentText },

  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 18,
    marginTop: 16,
    marginBottom: 26,
  },
  categoryItem: { width: "23%", alignItems: "center", gap: 8 },
  categoryIconTile: {
    width: 62,
    height: 62,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  categoryLabel: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 12,
    color: t.w(0.85),
  },

  featuredRow: { gap: 14, paddingBottom: 6, marginBottom: 20 },
  featuredCard: {
    width: 260,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  featuredImageWrapper: { height: 150 },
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
  featuredContent: { padding: 14 },
  featuredCategory: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 11,
    letterSpacing: 0.8,
    color: t.accentText,
  },
  featuredTitle: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 16,
    color: t.text,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 6 },
  locationText: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.muted },
  featuredFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  featuredPay: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: t.w(0.1),
  },
  typePillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: t.muted },

  latestList: { gap: 12 },
  latestCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  latestImage: { width: 84, height: 84, borderRadius: 16 },
  latestContent: { flex: 1 },
  tagRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  categoryTag: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 10,
    letterSpacing: 0.8,
    color: t.accentText,
  },
  latestTitle: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  employerText: {
    marginTop: 3,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  latestFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  latestPay: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.text },
  postedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  postedText: { fontFamily: "PlusJakartaSans-Regular", fontSize: 11, color: t.muted },
  bookmarkButton: {
    alignSelf: "flex-start",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.w(0.08),
  },
  bookmarkButtonOn: { backgroundColor: ORANGE },
  artisanSearch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 50,
    paddingHorizontal: 16,
    marginBottom: 22,
    borderRadius: 25,
    borderWidth: 1,
    borderColor: t.w(0.12),
    backgroundColor: t.w(0.05),
  },
  artisanSearchInput: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    color: t.text,
  },
});