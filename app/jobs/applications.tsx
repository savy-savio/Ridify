import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useMyApplications } from "../../lib/api/queries/job";
import type { MyApplication } from "../../lib/api/types";
import { openDocument } from "../../lib/open-document";

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

/** The jobs the signed-in user has applied for, newest first */
export default function MyApplications() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const q = useMyApplications();
  const { show: showDialog, dialog } = useAppDialog();

  const applications = q.data?.data ?? [];

  const statusStyle = (status?: string) => {
    switch ((status ?? "").toLowerCase()) {
      case "open":
        return { label: "Open", bg: t.greenSoft, color: t.green };
      case "paused":
        return { label: "Paused", bg: t.amberSoft, color: t.amber };
      case "filled":
        return { label: "Filled", bg: t.w(0.1), color: t.muted };
      case "closed":
        return { label: "Closed", bg: t.w(0.1), color: t.muted };
      case "archived":
        return { label: "Archived", bg: t.w(0.1), color: t.muted };
      default:
        return null;
    }
  };

  // opens the uploaded CV or cover letter inside the app
  const openFile = (url: string, what: string) =>
    openDocument(url).catch((e) =>
      showDialog({
        variant: "error",
        title: `Could not open ${what}`,
        message: e instanceof Error ? e.message : "Please try again.",
        primaryLabel: "OK",
      }),
    );

  const renderCard = (app: MyApplication) => {
    const job = app.jobId;
    const badge = statusStyle(job?.status);
    return (
      <View key={app._id} style={styles.card}>
        <Pressable
          style={styles.cardTop}
          onPress={() => router.push(`/jobs/application/${app._id}` as Href)}
        >
          <View style={styles.thumb}>
            <Feather name="briefcase" size={22} color={AUTH.orange} />
          </View>
          <View style={styles.cardInfo}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {job ? job.jobTitle : "This job is no longer available"}
            </Text>
            {!!job?.aboutJob && (
              <Text style={styles.cardMeta} numberOfLines={2}>
                {job.aboutJob}
              </Text>
            )}
            {!!job?.experience && (
              <Text style={styles.cardMeta}>Experience: {job.experience}</Text>
            )}
            <View style={styles.badgeRow}>
              {badge && (
                <View
                  style={[styles.statusBadge, { backgroundColor: badge.bg }]}
                >
                  <Text
                    style={[styles.statusBadgeText, { color: badge.color }]}
                  >
                    {badge.label}
                  </Text>
                </View>
              )}
              <View style={styles.appliedRow}>
                <Feather name="clock" size={12} color={t.muted} />
                <Text style={styles.appliedText}>
                  Applied {formatDate(app.createdAt)}
                </Text>
              </View>
            </View>
          </View>
        </Pressable>

        {!!app.description && (
          <Text style={styles.note} numberOfLines={3}>
            “{app.description}”
          </Text>
        )}

        <View style={styles.actionsRow}>
          <Pressable
            style={styles.actionButton}
            onPress={() => openFile(app.cv, "your CV")}
          >
            <Feather name="file-text" size={14} color={t.text} />
            <Text style={styles.actionText}>View CV</Text>
          </Pressable>
          <Pressable
            style={styles.actionButton}
            onPress={() => openFile(app.coverLetter, "your cover letter")}
          >
            <Feather name="file" size={14} color={t.text} />
            <Text style={styles.actionText}>Cover letter</Text>
          </Pressable>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>My applications</Text>
            <Text style={styles.headerSubtitle}>
              {applications.length}{" "}
              {applications.length === 1 ? "application" : "applications"}
            </Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => q.refetch()}
              tintColor={AUTH.orange}
            />
          }
        >
          {q.isError && (
            <Text style={styles.emptySubtitle}>
              Could not load your applications. {getErrorMessage(q.error)} Pull
              down to try again.
            </Text>
          )}

          {q.isLoading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptySubtitle}>
                Loading your applications…
              </Text>
            </View>
          ) : applications.length === 0 && !q.isError ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Feather name="send" size={24} color={AUTH.orange} />
              </View>
              <Text style={styles.emptyTitle}>No applications yet</Text>
              <Text style={styles.emptySubtitle}>
                Jobs you apply for will show up here.
              </Text>
            </View>
          ) : (
            applications.map(renderCard)
          )}
        </ScrollView>
      </SafeAreaView>
      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 14,
      backgroundColor: "transparent",
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      justifyContent: "center",
      alignItems: "center",
    },
    headerText: { flex: 1 },
    headerTitle: {
      fontSize: 17,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    headerSubtitle: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      marginTop: 1,
    },
    listContent: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 40,
      gap: 14,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.cardBorder,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 12,
    },
    cardTop: { flexDirection: "row", gap: 12, marginBottom: 12 },
    thumb: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
    },
    cardInfo: { flex: 1, gap: 2 },
    cardTitle: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginBottom: 2,
    },
    cardMeta: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      lineHeight: 17,
    },
    badgeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginTop: 6,
    },
    statusBadge: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    statusBadgeText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-SemiBold",
    },
    appliedRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    appliedText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    note: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      lineHeight: 18,
      fontStyle: "italic",
      marginBottom: 12,
    },
    actionsRow: { flexDirection: "row", gap: 8 },
    actionButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      paddingVertical: 10,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.w(0.08),
    },
    actionText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    emptyState: {
      alignItems: "center",
      paddingTop: 80,
      paddingHorizontal: 30,
      gap: 8,
    },
    emptyIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    emptySubtitle: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      textAlign: "center",
      lineHeight: 19,
    },
  });
