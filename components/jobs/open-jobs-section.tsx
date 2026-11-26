import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { AUTH } from "../auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import { useAllJobs } from "../../lib/api/queries/job";
import { useUserDashboard } from "../../lib/api/queries/userProperties";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;

const postedAgo = (iso?: string | null) => {
  if (!iso) return "";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "";
  const minutes = Math.floor((Date.now() - ms) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

/**
 * "Latest jobs" list.
 * Jobs come from the dashboard (GET /api/v1/user/dashboard) and from
 * GET /api/v1/hr/allJobs, joined together without repeats.
 */
export default function OpenJobsSection() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const dashboard = useUserDashboard();
  const allJobs = useAllJobs();

  const jobs = useMemo(() => {
    const seen = new Set<string>();
    return [...(dashboard.data?.jobs ?? []), ...(allJobs.data?.data ?? [])]
      .filter((j) => {
        if (seen.has(j._id)) return false;
        seen.add(j._id);
        return true;
      })
      .filter((j) => (j.status ?? "open") === "open" && !(j as any).isDeleted)
      .sort(
        (a, b) =>
          (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0),
      );
  }, [dashboard.data, allJobs.data]);

  const loading = (dashboard.isLoading || allJobs.isLoading) && jobs.length === 0;
  const failed = dashboard.isError && allJobs.isError && jobs.length === 0;
  const error = dashboard.error ?? allJobs.error;
  const retry = () => {
    dashboard.refetch();
    allJobs.refetch();
  };

  return (
    <View>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Latest jobs</Text>
          <Text style={styles.sectionSubtitle}>Newest openings from employers</Text>
        </View>
        {jobs.length > 0 && <Text style={styles.count}>{jobs.length}</Text>}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={ORANGE} />
        </View>
      ) : failed ? (
        <View style={styles.center}>
          <Feather name="wifi-off" size={24} color={ORANGE} />
          <Text style={styles.centerTitle}>Couldn’t load jobs</Text>
          <Text style={styles.centerSub}>{getErrorMessage(error)}</Text>
          <Pressable style={styles.retry} onPress={retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : jobs.length === 0 ? (
        <View style={styles.center}>
          <Feather name="briefcase" size={26} color={ORANGE} />
          <Text style={styles.centerTitle}>No jobs yet</Text>
          <Text style={styles.centerSub}>New jobs from employers will appear here.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {jobs.map((job) => {
            const ago = postedAgo(job.createdAt);
            return (
              <Pressable
                key={job._id}
                style={({ pressed }) => [styles.featuredCard, pressed && { opacity: 0.92 }]}
                onPress={() =>
                  router.push({ pathname: "/jobs/details/[id]" as any, params: { id: job._id } })
                }
              >
                <View style={styles.featuredImageWrapper}>
                  {job.image ? (
                    <Image source={{ uri: job.image }} style={styles.featuredImage} contentFit="contain" />
                  ) : (
                    <View style={[styles.featuredImage, styles.imagePlaceholder]}>
                      <Feather name="briefcase" size={30} color={t.w(0.35)} />
                    </View>
                  )}
                  <View style={styles.openBadge}>
                    <Feather name="check-circle" size={12} color={t.green} />
                    <Text style={styles.openBadgeText}>Open</Text>
                  </View>
                  {!!job.experience && (
                    <View style={styles.expBadge}>
                      <Text style={styles.expBadgeText} numberOfLines={1}>
                        {job.experience}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.featuredContent}>
                  <Text style={styles.featuredTitle} numberOfLines={1}>
                    {job.jobTitle}
                  </Text>
                  <Text style={styles.about} numberOfLines={2}>
                    {job.aboutJob}
                  </Text>
                  {!!ago && (
                    <View style={styles.agoRow}>
                      <Feather name="clock" size={12} color={t.muted} />
                      <Text style={styles.ago}>Posted {ago}</Text>
                    </View>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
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
      marginBottom: 14,
    },
    sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
    sectionSubtitle: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    count: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: t.muted },
    featuredCard: {
      width: "100%",
      borderRadius: 24,
      overflow: "hidden",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    featuredImageWrapper: { height: 170, backgroundColor: t.w(0.06) },
    featuredImage: { width: "100%", height: "100%" },
    imagePlaceholder: { alignItems: "center", justifyContent: "center" },
    openBadge: {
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
    openBadgeText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: "#FFFFFF" },
    expBadge: {
      position: "absolute",
      left: 12,
      bottom: 12,
      maxWidth: 240,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: ORANGE,
    },
    expBadgeText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 12, color: "#FFFFFF" },
    featuredContent: { padding: 14 },
    featuredTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 16, color: t.text },
    agoRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 10 },
    list: { gap: 12 },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.w(0.1),
      backgroundColor: t.w(0.04),
    },
    thumb: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: t.w(0.06),
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    about: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 17,
      color: t.muted,
    },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8 },
    pill: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    pillText: {
      flexShrink: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },
    ago: { fontFamily: "PlusJakartaSans-Regular", fontSize: 11, color: t.muted },
    center: { alignItems: "center", paddingVertical: 36, paddingHorizontal: 24, gap: 8 },
    centerTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    centerSub: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
      textAlign: "center",
    },
    retry: {
      marginTop: 8,
      paddingHorizontal: 22,
      paddingVertical: 10,
      borderRadius: 18,
      backgroundColor: ORANGE,
    },
    retryText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: "#FFFFFF" },
  });