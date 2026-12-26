import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { getErrorMessage } from "../../../lib/api/client";
import {
  allJobsKey,
  useChangeJobStatus,
  useAllJobs,
  useDeleteJob,
  useOneJob,
} from "../../../lib/api/queries/job";
import type { JobStatus } from "../../../lib/api/types";
import { queryClient } from "../../../lib/query-client";
import { userIdFromToken } from "../../../lib/token-user-id";
import { useAuthStore } from "../../../store/auth-store";
import { useUserStore } from "../../../store/user-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;
const RED = "#F0616D";

const STATUS_OPTIONS: { value: JobStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "paused", label: "Paused" },
  { value: "filled", label: "Filled" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
];

const statusLabel = (status?: string) =>
  STATUS_OPTIONS.find((o) => o.value === (status ?? "open").toLowerCase())?.label ?? "Open";

const posted = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
};

type FeatherName = React.ComponentProps<typeof Feather>["name"];

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

const roleText = (role?: string) => {
  const r = (role ?? "").toLowerCase();
  if (!r) return "";
  if (r === "hr") return "HR";
  return r.charAt(0).toUpperCase() + r.slice(1);
};

/**
 * "install wiring, read blueprints, and follow safety rules"  ->  list items.
 * Splits at commas (not inside numbers like 1,000) and at new lines.
 */
const toList = (text?: string | null): string[] =>
  (text ?? "")
    .split(/,(?!\d)|\n+/)
    .map((part) =>
      part
        .trim()
        .replace(/^(and|or|&)\s+/i, "")
        .replace(/[.;]+$/, "")
        .trim(),
    )
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));

export default function JobDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobQuery = useOneJob(id); // GET /api/v1/hr/getByJobId/{jobId}
  const token = useAuthStore((s) => s.token);
  // the saved profile may not have the id, so fall back to the one inside the token
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token);
  const changeJob = useChangeJobStatus(); // PATCH /api/v1/job/changeStatus/{jobId}
  const deleteJob = useDeleteJob(); // DELETE /api/v1/job/deleteJob/{jobId}
  const { show: showDialog, dialog } = useAppDialog();

  const [showStatuses, setShowStatuses] = useState(false);
  const [localStatus, setLocalStatus] = useState<string | undefined>(undefined);

  const job = jobQuery.data?.data;
  const poster = jobQuery.data?.poster;
  // Who posted it: the job itself may not say, so the jobs list is checked as well
  const allJobs = useAllJobs();
  const listedPoster = allJobs.data?.data.find((j) => j._id === id)?.posterId;
  const posterId = job?.posterId || listedPoster || "";
  const ownerKnown = !!posterId || !allJobs.isLoading;
  const isMine = !!myId && !!posterId && posterId === myId;
  const currentStatus = (localStatus ?? job?.status ?? "open").toLowerCase();
  const busy = changeJob.isPending || deleteJob.isPending;
  const goBack = () => router.back();

  // pick a new status for my job
  const updateStatus = (status: JobStatus) => {
    if (!job || busy || status === currentStatus) return;
    changeJob.mutate(
      { jobId: job._id, status },
      {
        onSuccess: (res) => {
          setLocalStatus(res.data?.status ?? status);
          setShowStatuses(false);
          // the lists should show the change too
          queryClient.invalidateQueries({ queryKey: allJobsKey });
        },
        onError: (e) =>
          showDialog({
            variant: "error",
            title: "Could not update status",
            message: getErrorMessage(e),
            primaryLabel: "OK",
          }),
      },
    );
  };

  // ask first, then delete my job
  const confirmDelete = () => {
    if (!job || busy) return;
    showDialog({
      variant: "warning",
      title: "Delete job?",
      message: `“${job.jobTitle}” will be permanently deleted. This can't be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      onPrimary: () =>
        deleteJob.mutate(job._id, {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: allJobsKey });
            showDialog({
              variant: "success",
              title: "Job deleted",
              message: "Your job has been removed.",
              primaryLabel: "Done",
              onPrimary: () => router.back(),
            });
          },
          onError: (e) =>
            showDialog({
              variant: "error",
              title: "Could not delete job",
              message: getErrorMessage(e),
              primaryLabel: "OK",
            }),
        }),
      secondaryLabel: "Cancel",
    });
  };

  const header = (
    <View style={styles.header}>
      <Pressable style={styles.backButton} onPress={goBack}>
        <Feather name="chevron-left" size={20} color={t.text} />
      </Pressable>
      <Text style={styles.headerTitle} numberOfLines={1}>
        Job details
      </Text>
    </View>
  );

  if (!job) {
    return (
      <View style={styles.screen}>
        <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
        <AuthBackground />
        <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
          {header}
          <View style={styles.center}>
            {jobQuery.isLoading ? (
              <ActivityIndicator color={ORANGE} />
            ) : (
              <>
                <Feather name="alert-circle" size={26} color={ORANGE} />
                <Text style={styles.centerTitle}>
                  {jobQuery.isError ? "Couldn’t load this job" : "Job not found"}
                </Text>
                <Text style={styles.centerSub}>
                  {jobQuery.isError
                    ? getErrorMessage(jobQuery.error)
                    : "This job may have been closed or removed."}
                </Text>
                <Pressable
                  style={styles.button}
                  onPress={jobQuery.isError ? () => jobQuery.refetch() : goBack}
                >
                  <Text style={styles.buttonText}>{jobQuery.isError ? "Try again" : "Go back"}</Text>
                </Pressable>
              </>
            )}
          </View>
        </SafeAreaView>
        {dialog}
      </View>
    );
  }

  const statusTone =
    currentStatus === "open"
      ? t.green
      : currentStatus === "paused"
        ? t.amber
        : currentStatus === "filled"
          ? t.blue
          : t.muted;

  const facts = [
    job.experience ? { icon: "clock" as FeatherName, label: "Experience", value: job.experience } : null,
    posted(job.createdAt)
      ? { icon: "calendar" as FeatherName, label: "Posted", value: posted(job.createdAt) }
      : null,
  ].filter(Boolean) as { icon: FeatherName; label: string; value: string }[];

  /* A titled card */
  const card = (icon: FeatherName, title: string, children: React.ReactNode) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIcon}>
          <Feather name={icon} size={16} color={t.accentText} />
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );

  /* Plain paragraph card */
  const textSection = (icon: FeatherName, title: string, body?: string) =>
    body?.trim() ? card(icon, title, <Text style={styles.body}>{body.trim()}</Text>) : null;

  /* Card with a bullet list when the text has commas */
  const listSection = (icon: FeatherName, title: string, body?: string) => {
    const items = toList(body);
    if (items.length === 0) return null;
    if (items.length === 1) return card(icon, title, <Text style={styles.body}>{body?.trim()}</Text>);
    return card(
      icon,
      title,
      <View style={styles.list}>
        {items.map((item, i) => (
          <View key={`${i}-${item}`} style={styles.listRow}>
            <View style={styles.bullet} />
            <Text style={styles.listText}>{item}</Text>
          </View>
        ))}
      </View>,
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {header}

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {/* Title block */}
          <View style={styles.hero}>
            {!!job.image && (
              <View style={styles.coverWrap}>
                <Image source={{ uri: job.image }} style={styles.cover} contentFit="contain" />
              </View>
            )}
            <View style={styles.badges}>
              <View style={[styles.badge, { backgroundColor: `${statusTone}22` }]}>
                <View style={[styles.badgeDot, { backgroundColor: statusTone }]} />
                <Text style={[styles.badgeText, { color: statusTone }]}>{statusLabel(currentStatus)}</Text>
              </View>
              {isMine && (
                <View style={[styles.badge, { backgroundColor: t.w(0.08) }]}>
                  <Feather name="user-check" size={12} color={t.text} />
                  <Text style={[styles.badgeText, { color: t.text }]}>Your job</Text>
                </View>
              )}
            </View>
            <Text style={styles.title}>{job.jobTitle}</Text>
          </View>

          {/* Quick facts */}
          {facts.length > 0 && (
            <View style={styles.facts}>
              {facts.map((f) => (
                <View key={f.label} style={styles.factTile}>
                  <View style={styles.factIcon}>
                    <Feather name={f.icon} size={16} color={t.accentText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.factLabel}>{f.label}</Text>
                    <Text style={styles.factValue} numberOfLines={2}>
                      {f.value}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Who posted it */}
          {!!poster?.fullName && (
            <View style={styles.posterCard}>
              {poster.image ? (
                <Image source={{ uri: poster.image }} style={styles.posterAvatar} contentFit="cover" />
              ) : (
                <View style={[styles.posterAvatar, styles.posterAvatarFallback]}>
                  <Text style={styles.posterInitials}>{initialsOf(poster.fullName)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.posterLabel}>Posted by</Text>
                <Text style={styles.posterName} numberOfLines={1}>
                  {poster.fullName}
                  {isMine ? " (you)" : ""}
                </Text>
              </View>
              {!!roleText(poster.role) && (
                <View style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{roleText(poster.role)}</Text>
                </View>
              )}
            </View>
          )}

          {textSection("info", "About the role", job.aboutJob)}
          {listSection("file-text", "Job description", job.description)}
          {listSection("award", "Qualification", job.qualification)}
        </ScrollView>

        {!ownerKnown ? null : isMine ? (
          /* My job: change its status or delete it */
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            {showStatuses && (
              <View style={styles.statusRow}>
                {STATUS_OPTIONS.map((option) => {
                  const selected = currentStatus === option.value;
                  return (
                    <Pressable
                      key={option.value}
                      disabled={busy}
                      onPress={() => updateStatus(option.value)}
                      style={[styles.statusChip, selected && styles.statusChipOn]}
                    >
                      <Text style={[styles.statusChipText, selected && { color: "#FFFFFF" }]}>
                        {option.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <View style={styles.ownerRow}>
              <Pressable
                disabled={busy}
                style={({ pressed }) => [styles.statusButton, pressed && { opacity: 0.9 }]}
                onPress={() => setShowStatuses((v) => !v)}
              >
                {changeJob.isPending ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Feather name="refresh-cw" size={16} color="#FFFFFF" />
                    <Text style={styles.applyText}>Change status</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                disabled={busy}
                style={({ pressed }) => [styles.deleteButton, pressed && { opacity: 0.9 }]}
                onPress={confirmDelete}
              >
                {deleteJob.isPending ? (
                  <ActivityIndicator color={RED} />
                ) : (
                  <>
                    <Feather name="trash-2" size={16} color={RED} />
                    <Text style={styles.deleteText}>Delete</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        ) : (
          /* Someone else's job: apply */
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <Pressable
              style={({ pressed }) => [styles.applyButton, pressed && { opacity: 0.9 }]}
              onPress={() =>
                router.push({
                  pathname: "/jobs/apply" as any,
                  params: { jobId: job._id, title: job.jobTitle },
                })
              }
            >
              <Feather name="send" size={16} color="#FFFFFF" />
              <Text style={styles.applyText}>Apply for this job</Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.06),
    },
    headerTitle: { flex: 1, fontFamily: "PlusJakartaSans-Bold", fontSize: 18, color: t.text },
    content: { padding: 20, paddingBottom: 28, gap: 16 },

    /* title block */
    hero: {
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    coverWrap: {
      height: 190,
      borderRadius: 16,
      overflow: "hidden",
      marginBottom: 16,
      backgroundColor: t.fill,
    },
    cover: { width: "100%", height: "100%" },
    badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
    },
    badgeDot: { width: 7, height: 7, borderRadius: 4 },
    badgeText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12 },
    title: {
      marginTop: 12,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 23,
      lineHeight: 30,
      color: t.text,
    },

    /* quick facts */
    facts: { flexDirection: "row", gap: 12 },
    factTile: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    factIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    factLabel: { fontFamily: "PlusJakartaSans-Regular", fontSize: 11.5, color: t.muted },
    factValue: { marginTop: 2, fontFamily: "PlusJakartaSans-Bold", fontSize: 13.5, color: t.text },

    /* who posted it */
    posterCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    posterAvatar: { width: 46, height: 46, borderRadius: 23 },
    posterAvatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,133,0,0.2)",
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.4)",
    },
    posterInitials: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.accentText },
    posterLabel: { fontFamily: "PlusJakartaSans-Regular", fontSize: 11.5, color: t.muted },
    posterName: { marginTop: 2, fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    rolePill: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 14,
      backgroundColor: t.orangeSoft,
    },
    rolePillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12, color: t.accentText },

    /* section cards */
    card: {
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    cardHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
    cardIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    cardTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 16, color: t.text },
    body: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 22,
      color: t.w(0.85),
    },
    list: { gap: 12 },
    listRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
    bullet: {
      width: 7,
      height: 7,
      borderRadius: 4,
      marginTop: 8,
      backgroundColor: ORANGE,
    },
    listText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 22,
      color: t.w(0.85),
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
      backgroundColor: t.bg,
    },
    applyButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      borderRadius: 26,
      backgroundColor: ORANGE,
    },
    applyText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: "#FFFFFF" },

    // my job: status and delete
    statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
    statusChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.w(0.14),
      backgroundColor: t.w(0.05),
    },
    statusChipOn: { backgroundColor: ORANGE, borderColor: ORANGE },
    statusChipText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 13, color: t.text },
    ownerRow: { flexDirection: "row", gap: 12 },
    statusButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      borderRadius: 26,
      backgroundColor: ORANGE,
    },
    deleteButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      paddingHorizontal: 22,
      borderRadius: 26,
      borderWidth: 1.5,
      borderColor: RED,
    },
    deleteText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: RED },

    center: { alignItems: "center", paddingVertical: 70, paddingHorizontal: 30, gap: 10 },
    centerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
      textAlign: "center",
    },
    centerSub: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
      textAlign: "center",
    },
    button: {
      marginTop: 12,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 18,
      backgroundColor: ORANGE,
    },
    buttonText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13, color: "#FFFFFF" },
  });