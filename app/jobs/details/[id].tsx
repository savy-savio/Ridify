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
  useDeleteJob,
  useOneJob,
} from "../../../lib/api/queries/job";
import type { JobStatus } from "../../../lib/api/types";
import { queryClient } from "../../../lib/query-client";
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

export default function JobDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobQuery = useOneJob(id); // GET /api/v1/job/oneJob/{jobId}
  const myId = useUserStore((s) => s.profile?.id);
  const changeJob = useChangeJobStatus(); // PATCH /api/v1/job/changeStatus/{jobId}
  const deleteJob = useDeleteJob(); // DELETE /api/v1/job/deleteJob/{jobId}
  const { show: showDialog, dialog } = useAppDialog();

  const [showStatuses, setShowStatuses] = useState(false);
  const [localStatus, setLocalStatus] = useState<string | undefined>(undefined);

  const job = jobQuery.data?.data;
  const isMine = !!myId && !!job && job.posterId === myId;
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

  const section = (title: string, body?: string) =>
    body ? (
      <>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.body}>{body}</Text>
      </>
    ) : null;

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {header}

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          {!!job.image && (
            <Image source={{ uri: job.image }} style={styles.cover} contentFit="cover" />
          )}
          <Text style={styles.title}>{job.jobTitle}</Text>
          <View style={styles.chips}>
            {isMine && (
              <View style={[styles.chip, { backgroundColor: t.w(0.1) }]}>
                <Feather name="user-check" size={12} color={t.text} />
                <Text style={[styles.chipText, { color: t.text }]}>Your job</Text>
              </View>
            )}
            {isMine && (
              <View style={styles.chip}>
                <Feather name="circle" size={12} color={ORANGE} />
                <Text style={styles.chipText}>{statusLabel(currentStatus)}</Text>
              </View>
            )}
            {!!job.experience && (
              <View style={styles.chip}>
                <Feather name="clock" size={12} color={ORANGE} />
                <Text style={styles.chipText}>{job.experience}</Text>
              </View>
            )}
          </View>

          {section("About the job", job.aboutJob)}
          {section("Job description", job.description)}
          {section("Qualification", job.qualification)}
          {section("Experience", job.experience)}

          {!!posted(job.createdAt) && <Text style={styles.posted}>Posted {posted(job.createdAt)}</Text>}
        </ScrollView>

        {isMine ? (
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
    content: { padding: 20, paddingBottom: 28 },
    cover: { width: "100%", height: 200, borderRadius: 18, marginBottom: 16 },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 22, color: t.text },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: "rgba(255,133,0,0.14)",
    },
    chipText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12, color: t.accentText },
    sectionTitle: {
      marginTop: 24,
      marginBottom: 8,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    body: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 21,
      color: t.w(0.85),
    },
    posted: {
      marginTop: 24,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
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