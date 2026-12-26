import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { getErrorMessage } from "../../../lib/api/client";
import {
  useJobApplicants,
  useServerListings,
} from "../../../lib/api/queries/job";
import type { JobApplication } from "../../../lib/api/types";
import { openDocument } from "../../../lib/open-document";
import { useListings } from "../../context/listingscontext";

type ApplicantStatus = "new" | "shortlist" | "interview" | "hired" | "rejected";

interface Applicant {
  id: string;
  name: string;
  role: string;
  location: string;
  rating: number;
  completed: number;
  verified: boolean;
  avatar?: string; // photo URL, falls back to initials
  status: ApplicantStatus;
}

const TABS: { id: ApplicantStatus; label: string }[] = [
  { id: "new", label: "New" },
  { id: "shortlist", label: "Shortlist" },
  { id: "interview", label: "Interview" },
  { id: "hired", label: "Hired" },
  { id: "rejected", label: "Rejected" },
];

// TODO: replace with applicants loaded from your backend for this listing.
// Set to false to see the empty state.
const USE_SAMPLE_DATA = true;

const SAMPLE_APPLICANTS: Applicant[] = [
  {
    id: "a1",
    name: "Adaeze Okafor",
    role: "Senior Agent",
    location: "Lekki",
    rating: 4.9,
    completed: 128,
    verified: true,
    status: "new",
  },
  {
    id: "a2",
    name: "Tunde Bakare",
    role: "Landlord",
    location: "Ikeja",
    rating: 4.8,
    completed: 42,
    verified: true,
    status: "new",
  },
  {
    id: "a3",
    name: "Chiamaka Eze",
    role: "Realtor",
    location: "Abuja",
    rating: 5,
    completed: 91,
    verified: true,
    status: "new",
  },
  {
    id: "a4",
    name: "Kelechi Nwosu",
    role: "Job Agent",
    location: "Port Harcourt",
    rating: 4.7,
    completed: 63,
    verified: true,
    status: "new",
  },
];

const getInitials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const formatRating = (rating: number) =>
  Number.isInteger(rating) ? `${rating}` : rating.toFixed(1);

type ActionVariant = "neutral" | "hire" | "reject";

interface ActionConfig {
  key: string;
  label: string;
  icon?: keyof typeof Feather.glyphMap;
  variant: ActionVariant;
  onPress: () => void;
}

// Sample pipeline for listings saved only on this phone
const LocalApplicants = () => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getListing } = useListings();
  const listing = getListing(id);

  const [applicants, setApplicants] = useState<Applicant[]>(
    USE_SAMPLE_DATA ? SAMPLE_APPLICANTS : [],
  );
  const [activeTab, setActiveTab] = useState<ApplicantStatus>("new");

  const visible = useMemo(
    () => applicants.filter((a) => a.status === activeTab),
    [applicants, activeTab],
  );

  const setStatus = (applicantId: string, status: ApplicantStatus) => {
    setApplicants((prev) =>
      prev.map((a) => (a.id === applicantId ? { ...a, status } : a)),
    );
  };

  const confirmStatus = (
    applicant: Applicant,
    status: ApplicantStatus,
    title: string,
    confirmLabel: string,
    destructive = false,
  ) => {
    showDialog({
      variant: "warning",
      title,
      message: `${applicant.name} will be moved to ${status}.`,
      primaryLabel: confirmLabel,
      primaryDestructive: destructive,
      onPrimary: () => setStatus(applicant.id, status),
      secondaryLabel: "Cancel",
    });
  };

  // Buttons depend on which stage the applicant is in
  const getActions = (applicant: Applicant): ActionConfig[] => {
    const hire: ActionConfig = {
      key: "hire",
      label: "Hire",
      icon: "check",
      variant: "hire",
      onPress: () =>
        confirmStatus(applicant, "hired", "Hire this applicant?", "Hire"),
    };
    const reject: ActionConfig = {
      key: "reject",
      label: "Reject",
      icon: "x",
      variant: "reject",
      onPress: () =>
        confirmStatus(
          applicant,
          "rejected",
          "Reject this applicant?",
          "Reject",
          true,
        ),
    };

    switch (applicant.status) {
      case "new":
        return [
          {
            key: "shortlist",
            label: "Shortlist",
            variant: "neutral",
            onPress: () => setStatus(applicant.id, "shortlist"),
          },
          hire,
          reject,
        ];
      case "shortlist":
        return [
          {
            key: "interview",
            label: "Interview",
            variant: "neutral",
            onPress: () => setStatus(applicant.id, "interview"),
          },
          hire,
          reject,
        ];
      case "interview":
        return [hire, reject];
      case "hired":
      case "rejected":
        return [
          {
            key: "undo",
            label: "Move back to New",
            icon: "rotate-ccw",
            variant: "neutral",
            onPress: () => setStatus(applicant.id, "new"),
          },
        ];
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={22} color={th.text} />
        </Pressable>

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Applicants</Text>
          {!!listing?.title && (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {listing.title}
            </Text>
          )}
        </View>
      </View>

      {/* Status tabs */}
      <View style={styles.tabsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsRow}
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  style={[styles.tabText, isActive && styles.tabTextActive]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Applicants */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      >
        {visible.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name="users" size={24} color={th.text} />
            </View>
            <Text style={styles.emptyTitle}>No applicants here yet</Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === "new"
                ? "New applications will show up here."
                : `Applicants you move to ${TABS.find(
                    (t) => t.id === activeTab,
                  )?.label.toLowerCase()} will show up here.`}
            </Text>
          </View>
        ) : (
          visible.map((applicant) => (
            <View key={applicant.id} style={styles.card}>
              <View style={styles.cardTop}>
                {applicant.avatar ? (
                  <Image
                    source={{ uri: applicant.avatar }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {getInitials(applicant.name)}
                    </Text>
                  </View>
                )}

                <View style={styles.cardInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {applicant.name}
                    </Text>
                    {applicant.verified && (
                      <View style={styles.verifiedChip}>
                        <Feather name="shield" size={12} color={th.blue} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.roleText}>
                    {applicant.role} · {applicant.location}
                  </Text>
                  <View style={styles.ratingRow}>
                    <Feather name="star" size={12} color={th.accentText} />
                    <Text style={styles.ratingText}>
                      {formatRating(applicant.rating)} · {applicant.completed}{" "}
                      completed
                    </Text>
                  </View>
                </View>

                <Pressable
                  style={styles.chatButton}
                  onPress={() =>
                    router.push({
                      pathname: "/chats/[id]",
                      params: {
                        // one conversation per applicant per listing
                        id: `${id}_${applicant.id}`,
                        name: applicant.name,
                        context: [listing?.title, listing?.city]
                          .filter(Boolean)
                          .join(" · "),
                      },
                    } as Href)
                  }
                >
                  <Feather name="message-circle" size={20} color="#FFFFFF" />
                </Pressable>
              </View>

              {/* Actions */}
              <View style={styles.actionsRow}>
                {getActions(applicant).map((action) => (
                  <Pressable
                    key={action.key}
                    style={[
                      styles.actionButton,
                      action.variant === "hire" && styles.hireButton,
                      action.variant === "reject" && styles.rejectButton,
                    ]}
                    onPress={action.onPress}
                  >
                    {action.icon && (
                      <Feather
                        name={action.icon}
                        size={14}
                        color={
                          action.variant === "hire"
                            ? th.green
                            : action.variant === "reject"
                              ? th.red
                              : th.text
                        }
                      />
                    )}
                    <Text
                      style={[
                        styles.actionText,
                        action.variant === "hire" && styles.hireText,
                        action.variant === "reject" && styles.rejectText,
                      ]}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {dialog}
    </SafeAreaView>
  );
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// Real applicants of a job you posted through the server
const ServerApplicants = () => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listings } = useServerListings();
  const listing = listings.find((l) => l.id === id);
  const q = useJobApplicants(id);
  const applicants = q.data?.data ?? [];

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

  const renderCard = (applicant: JobApplication) => (
    <View key={applicant._id} style={styles.card}>
      <Pressable
        style={styles.cardTop}
        onPress={() =>
          router.push(`/jobs/application/${applicant._id}` as Href)
        }
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {getInitials(applicant.fullname)}
          </Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.name} numberOfLines={1}>
            {applicant.fullname}
          </Text>
          <Text style={styles.roleText} numberOfLines={1}>
            {applicant.email}
          </Text>
          {!!formatDate(applicant.createdAt) && (
            <Text style={styles.roleText}>
              Applied {formatDate(applicant.createdAt)}
            </Text>
          )}
        </View>
      </Pressable>

      {!!applicant.description && (
        <Text style={styles.noteText}>“{applicant.description}”</Text>
      )}

      <View style={styles.actionsRow}>
        <Pressable
          style={styles.actionButton}
          onPress={() => open(`mailto:${applicant.email}`, "email")}
        >
          <Feather name="mail" size={14} color={th.text} />
          <Text style={styles.actionText}>Email</Text>
        </Pressable>
        <Pressable
          style={styles.actionButton}
          onPress={() => open(applicant.cv, "the CV")}
        >
          <Feather name="file-text" size={14} color={th.text} />
          <Text style={styles.actionText}>CV</Text>
        </Pressable>
        <Pressable
          style={styles.actionButton}
          onPress={() => open(applicant.coverLetter, "the cover letter")}
        >
          <Feather name="file" size={14} color={th.text} />
          <Text style={styles.actionText}>Cover letter</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={22} color={th.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Applicants</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {[
              q.data
                ? `${applicants.length} ${applicants.length === 1 ? "applicant" : "applicants"}`
                : "",
              listing?.title,
            ]
              .filter(Boolean)
              .join(" · ")}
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
            tintColor={th.primary}
          />
        }
      >
        {q.isLoading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptySubtitle}>Loading applicants…</Text>
          </View>
        ) : q.isError ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name="alert-circle" size={24} color={th.text} />
            </View>
            <Text style={styles.emptySubtitle}>{errorText}</Text>
          </View>
        ) : applicants.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name="users" size={24} color={th.text} />
            </View>
            <Text style={styles.emptyTitle}>No applicants yet</Text>
            <Text style={styles.emptySubtitle}>
              New applications will show up here.
            </Text>
          </View>
        ) : (
          applicants.map(renderCard)
        )}
      </ScrollView>

      {dialog}
    </SafeAreaView>
  );
};

// Jobs saved on this phone keep the sample pipeline, server jobs show real applicants
const Applicants = () => {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getListing } = useListings();
  const local = getListing(id);
  return local && !local.fromServer ? (
    <LocalApplicants />
  ) : (
    <ServerApplicants />
  );
};

export default Applicants;

const makeStyles = (th: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: th.bg,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 14,
      backgroundColor: th.card,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: th.card,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#001D40",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 8,
      elevation: 3,
    },
    headerText: {
      flex: 1,
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    headerSubtitle: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      marginTop: 1,
    },
    tabsWrapper: {
      backgroundColor: th.card,
      borderBottomWidth: 1,
      borderBottomColor: th.divider,
    },
    tabsRow: {
      paddingHorizontal: 20,
      paddingBottom: 14,
      gap: 8,
    },
    tab: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: th.bg,
      borderWidth: 1,
      borderColor: th.cardBorder,
    },
    tabActive: {
      backgroundColor: th.primary,
      borderColor: th.primary,
    },
    tabText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Medium",
      color: th.text,
    },
    tabTextActive: {
      color: "#FFFFFF",
      fontFamily: "PlusJakartaSans-SemiBold",
    },
    listContent: {
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 40,
      gap: 14,
    },
    card: {
      backgroundColor: th.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: th.divider,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 12,
      shadowColor: "#001D40",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 3,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 14,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: th.primary,
      justifyContent: "center",
      alignItems: "center",
    },
    avatarImage: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: th.pale,
    },
    avatarText: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
    },
    cardInfo: {
      flex: 1,
      gap: 2,
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    name: {
      flexShrink: 1,
      fontSize: 16,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    verifiedChip: {
      backgroundColor: th.blueSoft,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 10,
    },
    roleText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.textSoft,
    },
    ratingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 1,
    },
    ratingText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.textSoft,
    },
    chatButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: "#F57C00",
      justifyContent: "center",
      alignItems: "center",
    },
    actionsRow: {
      flexDirection: "row",
      gap: 8,
    },
    actionButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      height: 40,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: th.cardBorder,
      backgroundColor: th.card,
    },
    actionText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.text,
    },
    hireButton: {
      backgroundColor: th.greenSoft,
      borderColor: th.greenSoft,
    },
    hireText: {
      color: th.green,
    },
    rejectButton: {
      backgroundColor: th.redSoft,
      borderColor: th.redSoft,
    },
    rejectText: {
      color: th.red,
    },
    noteText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.textSoft,
      lineHeight: 18,
      fontStyle: "italic",
      marginBottom: 12,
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
      backgroundColor: th.pale,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 4,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.text,
    },
    emptySubtitle: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      textAlign: "center",
      lineHeight: 19,
    },
  });
