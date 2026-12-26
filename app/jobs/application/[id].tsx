import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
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
import { AUTH, AuthBackground } from "../../../components/auth/auth-ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { getErrorMessage } from "../../../lib/api/client";
import { useApplication } from "../../../lib/api/queries/job";
import { openDocument } from "../../../lib/open-document";

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/**
 * One job application. Both the applicant and the job's poster can open it.
 * Open it with: router.push(`/jobs/application/${applicationId}`)
 */
export default function ApplicationDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApplication(id);
  const { show: showDialog, dialog } = useAppDialog();

  const application = q.data?.data;

  // opens a link (CV, cover letter or email) and tells the user if it fails
  const open = (url: string, what: string) =>
    openDocument(url).catch((e) =>
      showDialog({
        variant: "error",
        title: `Could not open ${what}`,
        message: e instanceof Error ? e.message : "Please try again.",
        primaryLabel: "OK",
      }),
    );

  // show exactly what the server said
  const errorText = q.isError ? getErrorMessage(q.error) : "";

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
            <Text style={styles.headerTitle}>Application</Text>
            {!!application?.jobTitle && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {application.jobTitle}
              </Text>
            )}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={q.isRefetching}
              onRefresh={() => q.refetch()}
              tintColor={AUTH.orange}
            />
          }
        >
          {q.isLoading ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptySubtitle}>Loading application…</Text>
            </View>
          ) : q.isError || !application ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Feather name="alert-circle" size={24} color={AUTH.orange} />
              </View>
              <Text style={styles.emptySubtitle}>{errorText}</Text>
            </View>
          ) : (
            <>
              {/* Applicant */}
              <View style={styles.card}>
                <View style={styles.applicantRow}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {initialsOf(application.fullname)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name} numberOfLines={2}>
                      {application.fullname}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {application.email}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Details */}
              <View style={styles.card}>
                <View style={styles.row}>
                  <Feather name="briefcase" size={16} color={AUTH.orange} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>APPLIED FOR</Text>
                    <Text style={styles.value}>{application.jobTitle}</Text>
                  </View>
                </View>
                {!!formatDate(application.createdAt) && (
                  <>
                    <View style={styles.divider} />
                    <View style={styles.row}>
                      <Feather name="calendar" size={16} color={AUTH.orange} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.label}>DATE APPLIED</Text>
                        <Text style={styles.value}>
                          {formatDate(application.createdAt)}
                        </Text>
                      </View>
                    </View>
                  </>
                )}
                <View style={styles.divider} />
                <View style={styles.row}>
                  <Feather
                    name="message-square"
                    size={16}
                    color={AUTH.orange}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>NOTE TO THE EMPLOYER</Text>
                    <Text
                      style={[
                        styles.value,
                        !application.description && styles.muted,
                      ]}
                    >
                      {application.description || "No note added."}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Actions */}
              <View style={styles.actions}>
                <Pressable
                  style={styles.actionButton}
                  onPress={() => open(`mailto:${application.email}`, "email")}
                >
                  <Feather name="mail" size={16} color={t.text} />
                  <Text style={styles.actionText}>Email applicant</Text>
                </Pressable>
                <Pressable
                  style={styles.actionButton}
                  onPress={() => open(application.cv, "the CV")}
                >
                  <Feather name="file-text" size={16} color={t.text} />
                  <Text style={styles.actionText}>View CV</Text>
                </Pressable>
                <Pressable
                  style={styles.actionButton}
                  onPress={() =>
                    open(application.coverLetter, "the cover letter")
                  }
                >
                  <Feather name="file" size={16} color={t.text} />
                  <Text style={styles.actionText}>View cover letter</Text>
                </Pressable>
              </View>
            </>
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
    content: {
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
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    applicantRow: { flexDirection: "row", alignItems: "center", gap: 14 },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: AUTH.orange,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarText: {
      fontSize: 18,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
    },
    name: {
      fontSize: 17,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    meta: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      marginTop: 2,
    },
    row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
    divider: {
      height: 1,
      backgroundColor: t.w(0.06),
      marginVertical: 14,
    },
    label: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.muted,
      letterSpacing: 0.6,
    },
    value: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.text,
      marginTop: 3,
      lineHeight: 20,
    },
    muted: {
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    actions: { gap: 10 },
    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 14,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.w(0.08),
    },
    actionText: {
      fontSize: 14,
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
    emptySubtitle: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
      textAlign: "center",
      lineHeight: 19,
    },
  });
