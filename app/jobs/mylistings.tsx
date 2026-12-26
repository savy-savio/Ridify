import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  useChangeJobStatus,
  useDeleteJob,
  useServerListings,
} from "../../lib/api/queries/job";
import { usePostJobGuard } from "../../lib/use-post-job-guard";
import {
  Listing,
  ListingStatus,
  useListings,
} from "../context/listingscontext";

const formatNaira = (digits: string) =>
  digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const describeListing = (l: Listing) => {
  const kind = l.listingType === "vacancy" ? "Vacancy" : "Service";
  const line1 = l.clientName ? `${kind} · for ${l.clientName}` : kind;
  const pay = l.rate
    ? `₦${formatNaira(l.rate)}${l.rateUnit}`
    : "Rate on request";
  const line2 = `${l.city || l.area} · ${pay}`;
  return { line1, line2 };
};

const TABS: { id: ListingStatus; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "paused", label: "Paused" },
  { id: "filled", label: "Filled" },
  { id: "closed", label: "Closed" },
  { id: "archived", label: "Archived" },
];

const makeStatusStyles = (
  t: AppTheme,
): Record<ListingStatus, { label: string; bg: string; color: string }> => ({
  open: { label: "Open", bg: t.greenSoft, color: t.green },
  paused: { label: "Paused", bg: t.amberSoft, color: t.amber },
  filled: {
    label: "Filled",
    bg: t.isDark ? "rgba(129,140,248,0.18)" : "#EEF0FF",
    color: t.tone("#A5B4FC"),
  },
  closed: { label: "Closed", bg: t.w(0.1), color: t.muted },
  archived: { label: "Archived", bg: t.w(0.1), color: t.muted },
});

const STATUS_CHOICES: { value: ListingStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "paused", label: "Paused" },
  { value: "filled", label: "Filled" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
];

const MyListings = () => {
  const { theme: t } = useTheme();
  const { requireKyc } = usePostJobGuard(); // jobs can only be posted once verified
  const styles = useThemedStyles(makeStyles);
  const STATUS_STYLES = makeStatusStyles(t);
  const { listings: localListings, updateListingStatus } = useListings();
  const server = useServerListings();
  const changeJob = useChangeJobStatus();
  const deleteJob = useDeleteJob();
  const { show: showDialog, dialog } = useAppDialog();
  // the job whose status is being saved right now
  const busyId = changeJob.isPending
    ? changeJob.variables?.jobId
    : deleteJob.isPending
      ? deleteJob.variables
      : null;
  // jobs from the server first, then the ones saved on this phone
  const listings = useMemo(
    () => [...server.listings, ...localListings.filter((l) => !l.fromServer)],
    [server.listings, localListings],
  );
  const [activeTab, setActiveTab] = useState<ListingStatus>("open");
  // the job whose status picker is open
  const [pickerFor, setPickerFor] = useState<string | null>(null);

  const counts = useMemo(() => {
    const base: Record<ListingStatus, number> = {
      open: 0,
      paused: 0,
      filled: 0,
      closed: 0,
      archived: 0,
    };
    listings.forEach((l) => {
      base[l.status] += 1;
    });
    return base;
  }, [listings]);

  const visible = listings.filter((l) => l.status === activeTab);

  // jobs from the server are saved through the API, the rest stay on this phone
  const updateStatus = (listing: Listing, status: ListingStatus) => {
    if (!listing.fromServer) {
      updateListingStatus(listing.id, status);
      return;
    }
    changeJob.mutate(
      { jobId: listing.id, status },
      {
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

  // ask first, then delete the job on the server
  const confirmDelete = (listing: Listing) =>
    showDialog({
      variant: "warning",
      title: "Delete job?",
      message: `“${listing.title}” will be permanently deleted. This can't be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      onPrimary: () =>
        deleteJob.mutate(listing.id, {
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
            <Text style={styles.headerTitle}>My jobs & services</Text>
            <Text style={styles.headerSubtitle}>
              {listings.length} {listings.length === 1 ? "listing" : "listings"}
            </Text>
          </View>

          <Pressable
            style={styles.addButton}
            onPress={() => requireKyc(() => router.push("/jobs/post"))}
          >
            <Feather name="plus" size={22} color="#FFFFFF" />
          </Pressable>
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
              const label =
                tab.id === "archived"
                  ? tab.label
                  : `${tab.label} (${counts[tab.id]})`;
              return (
                <Pressable
                  key={tab.id}
                  style={[styles.tab, isActive && styles.tabActive]}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    style={[styles.tabText, isActive && styles.tabTextActive]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Listings */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={server.isRefetching}
              onRefresh={() => server.refetch()}
              tintColor={AUTH.orange}
            />
          }
        >
          {server.isError && (
            <Text style={styles.emptySubtitle}>
              Could not load your posted jobs. {getErrorMessage(server.error)}{" "}
              Pull down to try again.
            </Text>
          )}
          {server.isLoading && listings.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptySubtitle}>Loading your listings…</Text>
            </View>
          ) : visible.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Feather name="briefcase" size={24} color={AUTH.orange} />
              </View>
              <Text style={styles.emptyTitle}>Nothing here yet</Text>
              <Text style={styles.emptySubtitle}>
                Listings marked as{" "}
                {STATUS_STYLES[activeTab].label.toLowerCase()} will show up
                here.
              </Text>
            </View>
          ) : (
            visible.map((listing) => {
              const badge = STATUS_STYLES[listing.status];
              const info = describeListing(listing);
              const isOpen = listing.status === "open";
              const isPaused = listing.status === "paused";
              const busy = busyId === listing.id;

              return (
                <View key={listing.id} style={styles.card}>
                  <Pressable
                    style={styles.cardTop}
                    onPress={() => router.push(`/jobs/${listing.id}` as Href)}
                  >
                    {listing.photos[0] ? (
                      <Image
                        source={{ uri: listing.photos[0] }}
                        style={styles.thumbImage}
                      />
                    ) : (
                      <View style={styles.thumb}>
                        <Feather
                          name="briefcase"
                          size={22}
                          color={AUTH.orange}
                        />
                      </View>
                    )}

                    <View style={styles.cardInfo}>
                      <Text style={styles.cardTitle}>{listing.title}</Text>
                      <Text style={styles.cardMeta}>{info.line1}</Text>
                      <Text style={styles.cardMeta}>{info.line2}</Text>

                      <View style={styles.badgeRow}>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: badge.bg },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusBadgeText,
                              { color: badge.color },
                            ]}
                          >
                            {badge.label}
                          </Text>
                        </View>
                        {!listing.fromServer && (
                          <View style={styles.appliedRow}>
                            <Feather name="users" size={12} color={t.muted} />
                            <Text style={styles.appliedText}>
                              {listing.applicants} applied
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </Pressable>

                  {/* Applicants of a job from the server */}
                  {listing.fromServer && (
                    <View style={[styles.actionsRow, { marginBottom: 8 }]}>
                      <Pressable
                        style={styles.actionButton}
                        onPress={() =>
                          router.push(`/jobs/${listing.id}/applicants` as Href)
                        }
                      >
                        <Feather name="users" size={14} color={t.text} />
                        <Text style={styles.actionText}>View applicants</Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Actions for jobs from the server: change status and delete */}
                  {listing.fromServer && (
                    <View
                      style={[styles.actionsRow, busy && styles.actionsBusy]}
                    >
                      <Pressable
                        style={styles.actionButton}
                        disabled={busy}
                        onPress={() =>
                          setPickerFor((cur) =>
                            cur === listing.id ? null : listing.id,
                          )
                        }
                      >
                        <Feather name="refresh-cw" size={14} color={t.text} />
                        <Text style={styles.actionText}>Change status</Text>
                      </Pressable>

                      <Pressable
                        style={[styles.actionButton, styles.filledButton]}
                        disabled={busy}
                        onPress={() => confirmDelete(listing)}
                      >
                        <Feather name="trash-2" size={14} color={t.red} />
                        <Text style={[styles.actionText, styles.filledText]}>
                          Delete
                        </Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Pick any status for a job from the server */}
                  {listing.fromServer && pickerFor === listing.id && (
                    <View style={styles.statusPicker}>
                      {STATUS_CHOICES.map((choice) => {
                        const selected = listing.status === choice.value;
                        return (
                          <Pressable
                            key={choice.value}
                            disabled={busy}
                            style={[
                              styles.pickChip,
                              selected && styles.pickChipOn,
                            ]}
                            onPress={() => {
                              setPickerFor(null);
                              if (!selected)
                                updateStatus(listing, choice.value);
                            }}
                          >
                            <Text
                              style={[
                                styles.pickChipText,
                                selected && { color: "#FFFFFF" },
                              ]}
                            >
                              {choice.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}

                  {/* Actions for listings saved on this phone */}
                  {!listing.fromServer && (
                    <View style={styles.actionsRow}>
                      <Pressable
                        style={styles.actionButton}
                        onPress={() =>
                          router.push(`/jobs/${listing.id}/applicants` as Href)
                        }
                      >
                        <Feather name="users" size={14} color={t.text} />
                        <Text style={styles.actionText}>Applicants</Text>
                      </Pressable>

                      <Pressable
                        style={styles.actionButton}
                        onPress={() =>
                          requireKyc(() =>
                            router.push({
                              pathname: "/jobs/post",
                              params: { editId: listing.id },
                            } as Href),
                          )
                        }
                      >
                        <Feather name="edit-2" size={14} color={t.text} />
                        <Text style={styles.actionText}>Edit</Text>
                      </Pressable>

                      {(isOpen || isPaused) && (
                        <Pressable
                          style={styles.actionButton}
                          onPress={() =>
                            updateStatus(listing, isOpen ? "paused" : "open")
                          }
                        >
                          <Feather
                            name={isOpen ? "pause" : "play"}
                            size={14}
                            color={t.text}
                          />
                          <Text style={styles.actionText}>
                            {isOpen ? "Pause" : "Resume"}
                          </Text>
                        </Pressable>
                      )}

                      {(isOpen || isPaused) && (
                        <Pressable
                          style={[styles.actionButton, styles.filledButton]}
                          onPress={() => updateStatus(listing, "filled")}
                        >
                          <Feather name="x-circle" size={14} color={t.red} />
                          <Text style={[styles.actionText, styles.filledText]}>
                            Filled
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
      {dialog}
    </View>
  );
};

export default MyListings;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.bg,
    },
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
    headerText: {
      flex: 1,
    },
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
    addButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: AUTH.orange,
      justifyContent: "center",
      alignItems: "center",
    },
    tabsWrapper: {
      backgroundColor: "transparent",
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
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
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    tabActive: {
      backgroundColor: AUTH.orange,
      borderColor: AUTH.orange,
    },
    tabText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.w(0.8),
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
      backgroundColor: t.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.cardBorder,
      paddingHorizontal: 14,
      paddingTop: 14,
      paddingBottom: 12,
    },
    cardTop: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 12,
    },
    thumb: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
    },
    thumbImage: {
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: t.bgBottom,
    },
    cardInfo: {
      flex: 1,
      gap: 2,
    },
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
    appliedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    appliedText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    actionsRow: {
      flexDirection: "row",
      gap: 8,
    },
    actionsBusy: {
      opacity: 0.5,
    },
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
    statusPicker: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 10,
    },
    pickChip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.w(0.06),
    },
    pickChipOn: {
      backgroundColor: AUTH.orange,
      borderColor: AUTH.orange,
    },
    pickChipText: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.text,
    },
    filledButton: {
      borderColor: "rgba(255,138,128,0.4)",
      backgroundColor: "rgba(255,138,128,0.10)",
    },
    filledText: {
      color: t.red,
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
