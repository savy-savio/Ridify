import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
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
import { MyRentalsSkeleton } from "../../components/rental/rental-skeletons";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  useArchiveRental,
  useDeleteRental,
  useOwnerRentals,
  useUnarchiveRental,
} from "../../lib/api/queries/rental";
import type { Rental } from "../../lib/api/rental";
import {
  availabilityOf,
  categoryLabel,
  priceLabel,
} from "../../lib/rental-format";
import { useRentalOwnerInfo } from "../../lib/use-rental-owner";

const ORANGE = AUTH.orange;

type Tab = "active" | "archived";

export default function MyRentals() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const { ownerId, kyc, kycLoading, kycVerified } = useRentalOwnerInfo();

  const [tab, setTab] = useState<Tab>("active");
  // what this screen just did, in case the server list does not carry an archive flag
  const [archivedNow, setArchivedNow] = useState<Record<string, boolean>>({});
  const [deletedNow, setDeletedNow] = useState<Record<string, boolean>>({});

  // GET /api/v1/rental/ownerRentals/{rentalOwnerId}
  const query = useOwnerRentals(ownerId);
  const archive = useArchiveRental();
  const unarchive = useUnarchiveRental();
  const remove = useDeleteRental();

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const list: Rental[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const r of page.data) {
        if (seen.has(r._id) || r.isDeleted || deletedNow[r._id]) continue;
        seen.add(r._id);
        list.push(r);
      }
    }
    return list;
  }, [query.data, deletedNow]);

  const isArchived = (r: Rental) => archivedNow[r._id] ?? r.archive ?? false;
  const active = rows.filter((r) => !isArchived(r));
  const archived = rows.filter((r) => isArchived(r));
  const shown = tab === "active" ? active : archived;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rentaldashboard/home" as Href);
  };

  const edit = (id: string) => router.push(`/rentals/list?id=${id}` as Href);

  const doArchive = (r: Rental) =>
    showDialog({
      variant: "warning",
      title: "Archive this listing?",
      message:
        "It will be hidden from renters. You can restore it from the Archived tab.",
      primaryLabel: "Archive",
      secondaryLabel: "Cancel",
      errorTitle: "Could not archive",
      onPrimary: async () => {
        await archive.mutateAsync(r._id);
        setArchivedNow((s) => ({ ...s, [r._id]: true }));
      },
    });

  const doUnarchive = async (r: Rental) => {
    try {
      await unarchive.mutateAsync(r._id);
      setArchivedNow((s) => ({ ...s, [r._id]: false }));
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not restore",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  const doDelete = (r: Rental) =>
    showDialog({
      variant: "warning",
      title: "Delete this listing?",
      message:
        "Renters will no longer see it. This can’t be undone from the app.",
      primaryLabel: "Delete",
      primaryDestructive: true,
      secondaryLabel: "Cancel",
      errorTitle: "Could not delete",
      onPrimary: async () => {
        await remove.mutateAsync(r._id);
        setDeletedNow((s) => ({ ...s, [r._id]: true }));
      },
    });

  const startListing = () => {
    if (!kyc) {
      showDialog({
        variant: "info",
        title: "Complete your verification",
        message:
          "Submit your owner KYC first. You can list items once it is approved.",
        primaryLabel: "Start KYC",
        secondaryLabel: "Not now",
        onPrimary: () => router.push("/rental/personal-information" as Href),
      });
      return;
    }
    if (!kycVerified) {
      showDialog({
        variant: "warning",
        title: "Verification in progress",
        message:
          "Your KYC is still being reviewed. You can list items as soon as it is approved.",
        primaryLabel: "OK",
      });
      return;
    }
    router.push("/rentals/list" as Href);
  };

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "active", label: "Active", count: active.length },
    { id: "archived", label: "Archived", count: archived.length },
  ];

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={goBack}
            style={styles.roundBtn}
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <Text style={styles.topTitle}>My Rentals</Text>
          <Pressable
            onPress={startListing}
            style={styles.addBtn}
            accessibilityLabel="List an item"
          >
            <Feather name="plus" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.tabRow}>
          {tabs.map((x) => {
            const on = tab === x.id;
            return (
              <Pressable
                key={x.id}
                style={[styles.tabBtn, on && styles.tabBtnOn]}
                onPress={() => setTab(x.id)}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>
                  {x.label}
                </Text>
                <View style={[styles.bubble, on && styles.bubbleOn]}>
                  <Text style={[styles.bubbleText, on && { color: "#FFFFFF" }]}>
                    {x.count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={query.isRefetching && !query.isFetchingNextPage}
              onRefresh={() => query.refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {/* Verification status */}
          {!kycLoading && !kyc && (
            <Pressable
              style={[styles.banner, styles.bannerWarn]}
              onPress={() =>
                router.push("/rental/personal-information" as Href)
              }
            >
              <Feather name="alert-circle" size={18} color={t.amber} />
              <Text style={styles.bannerText}>
                You haven’t submitted your owner KYC yet. Tap to start.
              </Text>
            </Pressable>
          )}
          {!!kyc && !kycVerified && (
            <View style={[styles.banner, styles.bannerWarn]}>
              <Feather name="clock" size={18} color={t.amber} />
              <Text style={styles.bannerText}>
                Your KYC is being reviewed. You can list items once it is
                approved.
              </Text>
            </View>
          )}

          {query.isLoading ? (
            <View style={styles.center}>
              <MyRentalsSkeleton />
            </View>
          ) : query.isError ? (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>Couldn’t load your rentals</Text>
              <Text style={styles.emptySub}>
                {getErrorMessage(query.error)}
              </Text>
              <Pressable style={styles.retry} onPress={() => query.refetch()}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : shown.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons
                  name="package-variant"
                  size={28}
                  color={ORANGE}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {tab === "active" ? "No active listings" : "Nothing archived"}
              </Text>
              <Text style={styles.emptySub}>
                {tab === "active"
                  ? "Items you list for rent will show up here."
                  : "Listings you archive are kept here until you restore them."}
              </Text>
              {tab === "active" && (
                <Pressable style={styles.retry} onPress={startListing}>
                  <Text style={styles.retryText}>List an item</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {shown.map((r) => {
                const status = availabilityOf(r);
                const photo = r.itemPhotos?.[0];
                return (
                  <View key={r._id} style={styles.card}>
                    <Pressable
                      style={styles.cardTop}
                      onPress={() => router.push(`/rentals/${r._id}` as Href)}
                    >
                      {photo ? (
                        <Image
                          source={{ uri: photo }}
                          style={styles.thumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View style={[styles.thumb, styles.thumbFallback]}>
                          <Feather name="image" size={22} color={t.w(0.35)} />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cat}>
                          {categoryLabel(r.category)}
                        </Text>
                        <Text style={styles.name} numberOfLines={2}>
                          {r.itemName}
                        </Text>
                        <Text style={styles.loc} numberOfLines={1}>
                          {r.location}
                        </Text>
                        <View style={styles.priceRow}>
                          <Text style={styles.price}>{priceLabel(r)}</Text>
                          <View
                            style={[
                              styles.pill,
                              status.state === "available"
                                ? styles.pillOk
                                : styles.pillOff,
                            ]}
                          >
                            <Text
                              style={[
                                styles.pillText,
                                {
                                  color:
                                    status.state === "available"
                                      ? t.green
                                      : t.amber,
                                },
                              ]}
                            >
                              {status.label}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </Pressable>

                    <View style={styles.actions}>
                      <Pressable
                        style={styles.action}
                        onPress={() => edit(r._id)}
                      >
                        <Feather name="edit-2" size={14} color={t.text} />
                        <Text style={styles.actionText}>Edit</Text>
                      </Pressable>
                      {isArchived(r) ? (
                        <Pressable
                          style={styles.action}
                          onPress={() => doUnarchive(r)}
                        >
                          <Feather name="rotate-ccw" size={14} color={t.text} />
                          <Text style={styles.actionText}>Restore</Text>
                        </Pressable>
                      ) : (
                        <Pressable
                          style={styles.action}
                          onPress={() => doArchive(r)}
                        >
                          <Feather name="archive" size={14} color={t.text} />
                          <Text style={styles.actionText}>Archive</Text>
                        </Pressable>
                      )}
                      <Pressable
                        style={styles.action}
                        onPress={() => doDelete(r)}
                      >
                        <Feather name="trash-2" size={14} color={t.red} />
                        <Text style={[styles.actionText, { color: t.red }]}>
                          Delete
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}

              {query.isFetchingNextPage && (
                <View style={{ marginTop: 12 }}>
                  <MyRentalsSkeleton count={2} />
                </View>
              )}

              {query.hasNextPage && !query.isFetchingNextPage && (
                <Pressable
                  style={styles.more}
                  onPress={() => query.fetchNextPage()}
                >
                  <Text style={styles.moreText}>Load more</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    roundBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    addBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    topTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
    },

    tabRow: {
      flexDirection: "row",
      marginHorizontal: 20,
      marginTop: 4,
      padding: 4,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    tabBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 11,
      borderRadius: 18,
    },
    tabBtnOn: { backgroundColor: ORANGE },
    tabText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14,
      color: t.w(0.7),
    },
    tabTextOn: { color: "#FFFFFF" },
    bubble: {
      minWidth: 22,
      height: 22,
      borderRadius: 11,
      paddingHorizontal: 6,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.w(0.12),
    },
    bubbleOn: { backgroundColor: "rgba(255,255,255,0.28)" },
    bubbleText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: t.w(0.8),
    },

    content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 36 },

    banner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 14,
      borderRadius: 16,
      marginBottom: 16,
    },
    bannerWarn: { backgroundColor: t.amberSoft },
    bannerText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      lineHeight: 18,
      color: t.text,
    },

    card: {
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      overflow: "hidden",
    },
    cardTop: { flexDirection: "row", gap: 14, padding: 12 },
    thumb: {
      width: 92,
      height: 92,
      borderRadius: 16,
      backgroundColor: t.w(0.08),
    },
    thumbFallback: { alignItems: "center", justifyContent: "center" },
    cat: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },
    name: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      lineHeight: 20,
      color: t.text,
    },
    loc: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    priceRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 8,
      gap: 8,
    },
    price: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    pill: { borderRadius: 10, paddingHorizontal: 9, paddingVertical: 3 },
    pillOk: { backgroundColor: t.greenSoft },
    pillOff: { backgroundColor: t.amberSoft },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },

    actions: {
      flexDirection: "row",
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
    },
    action: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 13,
    },
    actionText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.text,
    },

    center: {
      alignItems: "center",
      paddingVertical: 60,
      paddingHorizontal: 24,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },
    emptyTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    emptySub: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 19,
      color: t.muted,
    },
    retry: {
      marginTop: 18,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 14,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
    more: {
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    moreText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
  });
