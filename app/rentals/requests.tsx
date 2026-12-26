import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, Stack, router, useLocalSearchParams } from "expo-router";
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
import { Chip } from "../../components/artisan/kyc-ui";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { RequestListSkeleton } from "../../components/rental/rental-skeletons";
import { StatusPill } from "../../components/rental/status-pill";
import { getErrorMessage } from "../../lib/api/client";
import {
  formatInspectionDate,
  formatShortDate,
} from "../../lib/api/inspection";
import {
  useMyRentalRequests,
  useReceivedRentalRequests,
} from "../../lib/api/queries/rentalRequest";
import type {
  RentalRequest,
  RentalRequestStatus,
} from "../../lib/api/rentalRequest";
import {
  REQUEST_STATUSES,
  asRentalPreview,
  asRequestPerson,
} from "../../lib/api/rentalRequest";
import { priceLabel } from "../../lib/rental-format";

const ORANGE = AUTH.orange;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * /rentals/requests?as=renter  -> requests I made
 * /rentals/requests?as=owner   -> requests people made on my listings
 */
export default function RentalRequests() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ as?: string }>();
  const role: "owner" | "renter" = params.as === "owner" ? "owner" : "renter";

  const [status, setStatus] = useState<RentalRequestStatus | undefined>(
    undefined,
  );

  // only the list for this role is loaded
  const received = useReceivedRentalRequests(status, {
    enabled: role === "owner",
  });
  const mine = useMyRentalRequests(status, { enabled: role === "renter" });
  const query = role === "owner" ? received : mine;

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const list: RentalRequest[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const r of page.data) {
        if (seen.has(r._id)) continue;
        seen.add(r._id);
        list.push(r);
      }
    }
    return list;
  }, [query.data]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rentaldashboard/home" as Href);
  };

  const total = query.data?.pages?.[0]?.total;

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
          <Text style={styles.topTitle}>
            {role === "owner" ? "Rental requests" : "My rental requests"}
          </Text>
          <View style={styles.roundBtn} />
        </View>
        <Text style={styles.subtitle}>
          {role === "owner"
            ? "People who asked to rent your items"
            : "Items you asked to rent"}
          {typeof total === "number" ? ` · ${total}` : ""}
        </Text>

        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            <Chip
              label="All"
              selected={!status}
              onPress={() => setStatus(undefined)}
            />
            {REQUEST_STATUSES.map((s) => (
              <Chip
                key={s}
                label={cap(s)}
                selected={status === s}
                onPress={() => setStatus(s)}
              />
            ))}
          </ScrollView>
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
          {query.isLoading ? (
            <View style={styles.center}>
              <RequestListSkeleton />
            </View>
          ) : query.isError ? (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>Couldn’t load requests</Text>
              <Text style={styles.emptySub}>
                {getErrorMessage(query.error)}
              </Text>
              <Pressable style={styles.retry} onPress={() => query.refetch()}>
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.center}>
              <View style={styles.emptyIcon}>
                <Feather name="inbox" size={26} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>No requests</Text>
              <Text style={styles.emptySub}>
                {status
                  ? `You have no ${status} requests.`
                  : role === "owner"
                    ? "When someone asks to rent your items, it shows up here."
                    : "Open a rental and tap “Request to rent” to get started."}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {rows.map((r) => {
                const rental = asRentalPreview(r.rentalId);
                const other =
                  role === "owner"
                    ? asRequestPerson(r.requestorId)
                    : asRequestPerson(r.rentalOwnerId);
                return (
                  <Pressable
                    key={r._id}
                    style={({ pressed }) => [
                      styles.card,
                      pressed && { opacity: 0.92 },
                    ]}
                    onPress={() =>
                      router.push(
                        `/rentals/request-details?id=${r._id}&as=${role}` as Href,
                      )
                    }
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.iconBox}>
                        <Feather name="calendar" size={20} color={ORANGE} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.name} numberOfLines={1}>
                          {rental?.itemName ?? "Rental request"}
                        </Text>
                        <Text style={styles.who} numberOfLines={1}>
                          {role === "owner" ? "From " : "Owner: "}
                          {other?.fullName || "Unknown"}
                        </Text>
                      </View>
                      <StatusPill status={r.status} />
                    </View>

                    <View style={styles.metaRow}>
                      <Feather name="clock" size={13} color={t.muted} />
                      <Text style={styles.meta}>
                        {formatInspectionDate(r.preferredDate)} ·{" "}
                        {r.preferredTime}
                      </Text>
                    </View>
                    <View style={styles.metaRow}>
                      {rental ? (
                        <Text style={styles.meta}>{priceLabel(rental)}</Text>
                      ) : (
                        <View />
                      )}
                      <Text style={styles.sent}>
                        Sent {formatShortDate(r.createdAt)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}

              {query.isFetchingNextPage && <RequestListSkeleton count={2} />}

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
    topTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
    },
    subtitle: {
      paddingHorizontal: 20,
      marginBottom: 12,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    chips: { paddingHorizontal: 20, gap: 8, paddingBottom: 6 },
    content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 36 },

    card: {
      padding: 16,
      gap: 10,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    iconBox: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    name: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    who: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      justifyContent: "space-between",
    },
    meta: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 12,
      color: t.textSoft,
    },
    sent: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.muted,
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
