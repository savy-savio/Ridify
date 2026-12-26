import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Href, Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { RequestDetailsSkeleton } from "../../components/rental/rental-skeletons";
import { StatusPill } from "../../components/rental/status-pill";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  formatInspectionDate,
  formatShortDate,
} from "../../lib/api/inspection";
import {
  useRentalRequest,
  useUpdateRequestStatus,
} from "../../lib/api/queries/rentalRequest";
import {
  AVAILABLE_FOR_OPTIONS,
  ITEM_CONDITION_OPTIONS,
  toOptionLabel,
} from "../../lib/api/rental";
import type { RentalRequestStatus } from "../../lib/api/rentalRequest";
import { asRentalPreview, asRequestPerson } from "../../lib/api/rentalRequest";
import { categoryLabel, priceLabel } from "../../lib/rental-format";

const ORANGE = AUTH.orange;

const Row = ({ label, value }: { label: string; value?: string }) => {
  const styles = useThemedStyles(makeStyles);
  if (!value) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
};

/** /rentals/request-details?id=...&as=owner|renter */
export default function RentalRequestDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { id, as } = useLocalSearchParams<{ id: string; as?: string }>();
  const role: "owner" | "renter" = as === "owner" ? "owner" : "renter";
  const { show: showDialog, dialog } = useAppDialog();

  const query = useRentalRequest(id, role);
  const update = useUpdateRequestStatus(); // PATCH /api/v1/request/status/{id}
  const req = query.data;
  const rental = req ? asRentalPreview(req.rentalId) : null;
  // the owner sees the person who asked; the renter sees the owner
  const other = req
    ? role === "owner"
      ? asRequestPerson(req.requestorId)
      : asRequestPerson(req.rentalOwnerId)
    : null;
  const status = (req?.status ?? "").toLowerCase();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/rentals/requests?as=${role}` as Href);
  };

  const change = (
    next: Exclude<RentalRequestStatus, "pending">,
    reason?: string,
  ) =>
    update.mutateAsync({
      id: id!,
      input: { status: next, declineReason: reason },
    });

  const accept = () =>
    showDialog({
      variant: "info",
      title: "Accept this request?",
      message: "The renter will be notified that you accepted.",
      primaryLabel: "Accept",
      secondaryLabel: "Not now",
      errorTitle: "Could not accept",
      onPrimary: async () => {
        await change("accepted");
      },
    });

  const decline = () =>
    showDialog({
      variant: "warning",
      title: "Decline this request?",
      message: "Tell the renter why. This can’t be changed afterwards.",
      askReason: true,
      reasonPlaceholder: "e.g. The item is not available on that date",
      primaryLabel: "Decline",
      primaryDestructive: true,
      secondaryLabel: "Back",
      errorTitle: "Could not decline",
      onPrimary: async (reason?: string) => {
        if (!reason?.trim())
          throw new Error("Please give a reason for declining.");
        await change("rejected", reason);
      },
    });

  const complete = () =>
    showDialog({
      variant: "success",
      title: "Mark as completed?",
      message: "Use this once the item has been rented and returned.",
      primaryLabel: "Mark completed",
      secondaryLabel: "Not yet",
      errorTitle: "Could not update",
      onPrimary: async () => {
        await change("completed");
      },
    });

  const cancel = () =>
    showDialog({
      variant: "warning",
      title: "Cancel this request?",
      message: "The renter will be notified. This can’t be changed afterwards.",
      primaryLabel: "Cancel request",
      primaryDestructive: true,
      secondaryLabel: "Keep it",
      errorTitle: "Could not cancel",
      onPrimary: async () => {
        await change("cancelled");
      },
    });

  const messageOther = () => {
    if (!other?._id) return;
    router.push({
      pathname: "/chats/[id]",
      params: {
        id: other._id,
        name: other.fullName || (role === "owner" ? "Renter" : "Rental owner"),
        context: rental?.itemName ?? "",
      },
    } as Href);
  };

  const open = (url: string) => Linking.openURL(url).catch(() => {});

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView
        style={{ flex: 1 }}
        edges={["top", "left", "right", "bottom"]}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={goBack}
            style={styles.roundBtn}
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <Text style={styles.topTitle}>Request details</Text>
          <View style={styles.roundBtn} />
        </View>

        {query.isLoading ? (
          <View style={styles.center}>
            <RequestDetailsSkeleton />
          </View>
        ) : query.isError || !req ? (
          <View style={styles.center}>
            <Text style={styles.errTitle}>Couldn’t load this request</Text>
            <Text style={styles.errSub}>{getErrorMessage(query.error)}</Text>
            <Pressable style={styles.retry} onPress={() => query.refetch()}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            refreshControl={
              <RefreshControl
                refreshing={query.isRefetching}
                onRefresh={() => query.refetch()}
                tintColor={ORANGE}
              />
            }
          >
            <View style={styles.statusRow}>
              <StatusPill status={req.status} />
              <Text style={styles.sent}>
                Sent {formatShortDate(req.createdAt)}
              </Text>
            </View>

            {status === "declined" && !!req.declineReason && (
              <View style={styles.reason}>
                <Text style={styles.reasonLabel}>Reason for declining</Text>
                <Text style={styles.reasonText}>{req.declineReason}</Text>
              </View>
            )}

            {/* The item */}
            {rental && (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/rentals/${rental._id}` as Href)}
              >
                <View style={styles.cardHead}>
                  <Feather name="package" size={18} color={ORANGE} />
                  <Text style={styles.cardTitle}>Item</Text>
                  <Feather name="chevron-right" size={18} color={t.muted} />
                </View>
                <Text style={styles.itemName}>{rental.itemName}</Text>
                <Text style={styles.itemPrice}>{priceLabel(rental)}</Text>
                <Row label="Category" value={categoryLabel(rental.category)} />
                <Row label="Location" value={rental.location} />
                <Row
                  label="Condition"
                  value={toOptionLabel(
                    ITEM_CONDITION_OPTIONS,
                    rental.itemCondition,
                  )}
                />
                <Row
                  label="Handover"
                  value={toOptionLabel(
                    AVAILABLE_FOR_OPTIONS,
                    rental.availableFor,
                  )}
                />
              </Pressable>
            )}

            {/* When + message */}
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Feather name="calendar" size={18} color={ORANGE} />
                <Text style={styles.cardTitle}>Request</Text>
              </View>
              <Row
                label="Preferred date"
                value={formatInspectionDate(req.preferredDate)}
              />
              <Row label="Preferred time" value={req.preferredTime} />
              <Row
                label="Message"
                value={req.message?.trim() || "No message"}
              />
            </View>

            {/* The other person */}
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Feather name="user" size={18} color={ORANGE} />
                <Text style={styles.cardTitle}>
                  {role === "owner" ? "Requested by" : "Rental owner"}
                </Text>
              </View>
              <Text style={styles.itemName}>
                {other?.fullName || "Unknown"}
              </Text>
              <View style={styles.contactRow}>
                {!!other?.phoneNumber && (
                  <Pressable
                    style={styles.contactBtn}
                    onPress={() => open(`tel:${other.phoneNumber}`)}
                  >
                    <Feather name="phone" size={15} color={t.text} />
                    <Text style={styles.contactText}>Call</Text>
                  </Pressable>
                )}
                {!!other?.email && (
                  <Pressable
                    style={styles.contactBtn}
                    onPress={() => open(`mailto:${other.email}`)}
                  >
                    <Feather name="mail" size={15} color={t.text} />
                    <Text style={styles.contactText}>Email</Text>
                  </Pressable>
                )}
                {!!other?._id && (
                  <Pressable style={styles.contactBtn} onPress={messageOther}>
                    <Feather name="message-circle" size={15} color={t.text} />
                    <Text style={styles.contactText}>Message</Text>
                  </Pressable>
                )}
              </View>
              <Row label="Phone" value={other?.phoneNumber} />
              <Row label="Email" value={other?.email} />
            </View>

            {/* Owner actions */}
            {role === "owner" && status === "pending" && (
              <View style={styles.actions}>
                <Pressable
                  style={[styles.actionBtn, styles.actionPrimary]}
                  onPress={accept}
                  disabled={update.isPending}
                >
                  <Feather name="check" size={17} color={t.onBtn} />
                  <Text style={[styles.actionText, { color: t.onBtn }]}>
                    Accept
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={decline}
                  disabled={update.isPending}
                >
                  <Feather name="x" size={17} color={t.red} />
                  <Text style={[styles.actionText, { color: t.red }]}>
                    Decline
                  </Text>
                </Pressable>
              </View>
            )}
            {role === "owner" && status === "accepted" && (
              <View style={styles.actions}>
                <Pressable
                  style={[styles.actionBtn, styles.actionPrimary]}
                  onPress={complete}
                  disabled={update.isPending}
                >
                  <Feather name="check-circle" size={17} color={t.onBtn} />
                  <Text style={[styles.actionText, { color: t.onBtn }]}>
                    Mark completed
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={cancel}
                  disabled={update.isPending}
                >
                  <Feather name="slash" size={17} color={t.red} />
                  <Text style={[styles.actionText, { color: t.red }]}>
                    Cancel
                  </Text>
                </Pressable>
              </View>
            )}
            {role === "owner" &&
              ["declined", "completed", "cancelled"].includes(status) && (
                <Text style={styles.note}>
                  This request is closed and can’t be changed.
                </Text>
              )}
            {role === "renter" && status === "pending" && (
              <Text style={styles.note}>
                Waiting for the owner to respond. You’ll be notified when they
                do.
              </Text>
            )}
          </ScrollView>
        )}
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
    topTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 40,
      gap: 14,
    },

    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    sent: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },

    reason: {
      padding: 14,
      borderRadius: 16,
      backgroundColor: t.redSoft,
      gap: 4,
    },
    reasonLabel: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.red,
    },
    reasonText: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      lineHeight: 19,
      color: t.text,
    },

    card: {
      padding: 16,
      borderRadius: 22,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    cardHead: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      marginBottom: 12,
    },
    cardTitle: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    itemName: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    itemPrice: {
      marginTop: 2,
      marginBottom: 6,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14,
      color: t.accentText,
    },
    row: {
      flexDirection: "row",
      gap: 14,
      paddingVertical: 9,
      borderTopWidth: 1,
      borderTopColor: t.w(0.06),
    },
    rowLabel: {
      width: "34%",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    rowValue: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      lineHeight: 19,
      color: t.text,
    },

    contactRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
      marginBottom: 8,
    },
    contactBtn: {
      flex: 1,
      height: 42,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: t.w(0.18),
      backgroundColor: t.w(0.04),
    },
    contactText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.text,
    },

    actions: { flexDirection: "row", gap: 12, marginTop: 4 },
    actionBtn: {
      flex: 1,
      height: 54,
      borderRadius: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: t.w(0.18),
      backgroundColor: t.w(0.04),
    },
    actionPrimary: { backgroundColor: t.btn, borderColor: t.btn },
    actionText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    note: {
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.muted,
      marginTop: 4,
    },

    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 30,
    },
    errTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    errSub: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    retry: {
      marginTop: 16,
      paddingHorizontal: 22,
      paddingVertical: 11,
      borderRadius: 14,
      backgroundColor: ORANGE,
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
  });
