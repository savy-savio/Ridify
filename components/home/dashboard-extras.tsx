import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, router, usePathname } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AUTH } from "../auth/auth-ui";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { firstImage } from "../../lib/image";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;
const JOB_PREVIEW = 6;
const ARTISAN_PREVIEW = 6;

const naira = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? `₦${n.toLocaleString("en-NG")}` : "Price on request";
};

// "perJob" -> "per job"
const rateWord = (v?: string) =>
  v ? ` / ${String(v).replace(/([A-Z])/g, " $1").toLowerCase()}` : "";

/** "Latest jobs" and "Artisans" rows for the Homes dashboard (from GET /api/v1/user/dashboard) */
export default function DashboardExtras() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dashboard = useUserDashboard();
  const pathname = usePathname();

  // each kind of dashboard has its own Jobs tab
  const jobsRoute = pathname.startsWith("/artisandashboard")
    ? "/artisandashboard/jobs"
    : pathname.startsWith("/employerdashboard")
      ? "/employerdashboard/jobs"
      : pathname.startsWith("/jobseekerdashboard")
        ? "/jobseekerdashboard/jobs"
        : "/userdashboard/jobs";

  const jobs = (dashboard.data?.jobs ?? [])
    .filter((j) => (j.status ?? "open") === "open" && !(j as any).isDeleted)
    .slice(0, JOB_PREVIEW);
  const artisans = (dashboard.data?.artisans ?? []).slice(0, ARTISAN_PREVIEW);

  if (jobs.length === 0 && artisans.length === 0) return null;

  return (
    <View>
      {/* Latest jobs */}
      {jobs.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Latest jobs</Text>
            <Pressable onPress={() => router.navigate(jobsRoute as Href)} hitSlop={10}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hList}
          >
            {jobs.map((job) => (
              <Pressable
                key={job._id}
                style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
                onPress={() =>
                  router.push({ pathname: "/jobs/details/[id]" as any, params: { id: job._id } })
                }
              >
                {job.image ? (
                  <Image source={{ uri: job.image }} style={styles.cardImage} contentFit="cover" />
                ) : (
                  <View style={[styles.cardImage, styles.cardPlaceholder]}>
                    <Feather name="briefcase" size={26} color={t.muted} />
                  </View>
                )}
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {job.jobTitle}
                  </Text>
                  <Text style={styles.cardAbout} numberOfLines={2}>
                    {job.aboutJob}
                  </Text>
                  {!!job.experience && (
                    <View style={styles.pill}>
                      <Feather name="clock" size={11} color={ORANGE} />
                      <Text style={styles.pillText} numberOfLines={1}>
                        {job.experience}
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {/* Artisans */}
      {artisans.length > 0 && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Artisans</Text>
            <Pressable onPress={() => router.push("/jobs/artisans" as Href)} hitSlop={10}>
              <Text style={styles.seeAll}>See all</Text>
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hList}
          >
            {artisans.map((s) => {
              const image = firstImage(s.photos);
              return (
                <Pressable
                  key={s._id}
                  style={({ pressed }) => [styles.card, pressed && { opacity: 0.92 }]}
                  onPress={() =>
                    router.push({ pathname: "/jobs/service/[id]" as any, params: { id: s._id } })
                  }
                >
                  {image ? (
                    <Image source={{ uri: image }} style={styles.cardImage} contentFit="cover" />
                  ) : (
                    <View style={[styles.cardImage, styles.cardPlaceholder]}>
                      <Feather name="tool" size={26} color={t.muted} />
                    </View>
                  )}
                  <View style={styles.cardBody}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {s.service}
                    </Text>
                    <Text style={styles.cardAbout} numberOfLines={1}>
                      {[s.category, s.cityState].filter(Boolean).join(" · ")}
                    </Text>
                    <Text style={styles.price}>
                      {naira(s.rate)}
                      {rateWord(s.rateType)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      )}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      marginTop: 26,
      marginBottom: 14,
    },
    sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
    seeAll: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: t.accentText },
    hList: { paddingHorizontal: 20, gap: 14 },
    card: {
      width: 230,
      borderRadius: 20,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: t.w(0.1),
      backgroundColor: t.w(0.04),
    },
    cardImage: { width: "100%", height: 120 },
    cardPlaceholder: { alignItems: "center", justifyContent: "center", backgroundColor: t.w(0.06) },
    cardBody: { padding: 12, gap: 3 },
    cardTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    cardAbout: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 17,
      color: t.muted,
    },
    pill: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: t.accentText },
    price: { marginTop: 4, fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: ORANGE },
  });