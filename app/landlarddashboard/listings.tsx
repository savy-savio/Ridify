import { Feather } from "@expo/vector-icons";
import { Href, router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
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
import { PropertyStatus, availabilityToStatus } from "../../lib/api/landlord";
import { useLandlordVerification } from "../../lib/api/queries/landlord";
import { guardUpload } from "../../lib/upload-gate";
import {
  useArchiveProperty,
  useArchivedProperties,
  useChangePropertyStatus,
  useDeleteProperty,
  useMyProperties,
  usePropertiesByStatus,
  useUnarchiveProperty,
  useViewStats,
} from "../../lib/api/queries/property";
import type {
  LandlordPropertySummary,
  PropertyViewStats,
} from "../../lib/api/types";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'
import { firstImage } from "../../lib/image";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;

type Status = PropertyStatus;

interface Listing {
  id: string;
  title: string;
  location: string;
  price: number;
  status: Status;
  image: string;
}

const STATUSES: Status[] = ["Available", "Rented", "Sold", "Unavailable"];
type Filter = "All" | Status | "Archived";
const FILTERS: Filter[] = ["All", ...STATUSES, "Archived"];

const makeStatusColors = (t: AppTheme): Record<Status, { bg: string; text: string }> => ({
  Available: { bg: t.greenSoft, text: t.green },
  Rented: { bg: "rgba(255,133,0,0.18)", text: t.accentText },
  Sold: { bg: t.blueSoft, text: t.blue },
  Unavailable: { bg: t.w(0.10), text: t.w(0.65) },
});

const formatPrice = (n: number) =>
  `₦${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}/year`;

/* ------------------------------- Pieces ------------------------------- */

const ActionButton = ({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <Pressable
    style={({ pressed }) => [
      styles.actionBtn,
      danger && styles.actionBtnDanger,
      pressed && { opacity: 0.75 },
    ]}
    onPress={onPress}
  >
    <Feather name={icon} size={13} color={danger ? t.red : t.text} />
    <Text style={[styles.actionText, danger && styles.actionTextDanger]}>{label}</Text>
  </Pressable>
)
};

const ListingCard = ({
  listing,
  onOpen,
  onMore,
  onEdit,
  onArchive,
  onStatus,
  onDelete,
  archived,
  onUnarchive,
}: {
  listing: Listing;
  onOpen: () => void;
  onMore: () => void;
  onEdit: () => void;
  onArchive: () => void;
  onStatus: () => void;
  onDelete: () => void;
  archived?: boolean;
  onUnarchive?: () => void;
}) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const colors = makeStatusColors(t)[listing.status];
  return (
    <View style={styles.card}>
      <Pressable style={styles.cardTop} onPress={onOpen}>
        {listing.image ? (
          <Image source={{ uri: listing.image }} style={styles.cardImage} />
        ) : (
          <View
            style={[styles.cardImage, { alignItems: "center", justifyContent: "center" }]}
          >
            <Feather name="home" size={22} color={t.muted} />
          </View>
        )}
        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {listing.title}
          </Text>
          <View style={styles.locationRow}>
            <Feather name="map-pin" size={11} color={t.muted} />
            <Text style={styles.cardLocation} numberOfLines={1}>
              {listing.location}
            </Text>
          </View>
          <View style={styles.cardMetaRow}>
            <View style={[styles.statusPill, { backgroundColor: colors.bg }]}>
              <Text style={[styles.statusText, { color: colors.text }]}>{listing.status}</Text>
            </View>
            <Text style={styles.cardPrice}>{formatPrice(listing.price)}</Text>
          </View>
        </View>
        {!archived && (
          <Pressable style={styles.moreButton} onPress={onMore} hitSlop={8}>
            <Feather name="more-horizontal" size={16} color={t.text} />
          </Pressable>
        )}
      </Pressable>

      <View style={styles.actionsRow}>
        {archived ? (
          <ActionButton
            icon="rotate-ccw"
            label="Unarchive"
            onPress={() => onUnarchive?.()}
          />
        ) : (
          <>
            <ActionButton icon="edit-2" label="Edit" onPress={onEdit} />
            <ActionButton icon="archive" label="Archive" onPress={onArchive} />
            <ActionButton icon="refresh-cw" label="Status" onPress={onStatus} />
            <ActionButton icon="trash-2" label="Delete" onPress={onDelete} danger />
          </>
        )}
      </View>
    </View>
  );
};

const BottomSheet = ({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    onRequestClose={onClose}
    statusBarTranslucent
  >
    <Pressable style={styles.overlay} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}}>
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle} numberOfLines={1}>
          {title}
        </Text>
        {children}
      </Pressable>
    </Pressable>
  </Modal>
)
};

/** Numbers + a small bar chart of new viewers per day */
const StatsBody = ({ data }: { data: PropertyViewStats }) => {
  const styles = useThemedStyles(makeStyles)
  const days = data.last30Days ?? [];
  const max = Math.max(1, ...days.map((d) => d.newViewers));
  const recent = days.reduce((sum, d) => sum + d.newViewers, 0);
  const tiles = [
    { label: "Total views", value: data.totalViews },
    { label: "Unique views", value: data.uniqueViews },
    { label: "New (30 days)", value: recent },
  ];
  return (
    <View>
      <View style={styles.statsRow}>
        {tiles.map((tile) => (
          <View key={tile.label} style={styles.statTile}>
            <Text style={styles.statValue}>{tile.value.toLocaleString()}</Text>
            <Text style={styles.statLabel}>{tile.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.statsHint}>New viewers per day, last 30 days</Text>
      {days.length === 0 ? (
        <Text style={styles.statsEmpty}>No views in the last 30 days.</Text>
      ) : (
        <View style={styles.barsRow}>
          {days.map((d) => (
            <View key={d.date} style={styles.barSlot}>
              <View
                style={[
                  styles.bar,
                  { height: `${Math.max(6, (d.newViewers / max) * 100)}%` },
                ]}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

/* ------------------------------- Screen ------------------------------- */

const ManageListings = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const activeQuery = useMyProperties();
  const archivedQuery = useArchivedProperties();
  const changeStatus = useChangePropertyStatus();
  const deleteProperty = useDeleteProperty();
  const archiveProperty = useArchiveProperty();
  const unarchiveProperty = useUnarchiveProperty();
  const { show: showDialog, dialog } = useAppDialog();

  // Only approved landlords can upload. Re-check each time this tab opens,
  // so an approval shows up without restarting the app.
  const { status: kycStatus, refetch: refetchKyc } = useLandlordVerification();
  useFocusEffect(
    useCallback(() => {
      refetchKyc();
    }, [refetchKyc]),
  );

  const toListing = (p: LandlordPropertySummary): Listing => ({
    id: p._id,
    title: p.title,
    location: [p.streetAddress, p.city].filter(Boolean).join(", "),
    price: Number(p.rent) || 0, // the server sends the rent as text
    // getByStatus sends "status"; the other lists send "availability"
    status: availabilityToStatus(p.status ?? p.availability),
    image: firstImage(p.gallery) ?? "",
  });
  const listings: Listing[] = (activeQuery.data ?? []).map(toListing);
  const archivedListings: Listing[] = (archivedQuery.data ?? []).map(toListing);

  const [filter, setFilter] = useState<Filter>("All");
  const showingArchived = filter === "Archived";
  // A status chip (Available, Rented...) loads from getByStatus
  const statusFilter: Status | undefined =
    filter === "All" || filter === "Archived" ? undefined : filter;
  const statusQuery = usePropertiesByStatus(statusFilter);
  const statusListings: Listing[] = (statusQuery.data ?? []).map(toListing);

  // The list on screen follows the selected chip
  const { isLoading, isError, error, refetch, isRefetching } = showingArchived
    ? archivedQuery
    : statusFilter
      ? statusQuery
      : activeQuery;
  const [menuFor, setMenuFor] = useState<Listing | null>(null);
  const [statusFor, setStatusFor] = useState<Listing | null>(null);
  const [statsFor, setStatsFor] = useState<Listing | null>(null);
  // Only loads while the statistics sheet is open
  const viewStats = useViewStats(statsFor?.id);

  const countFor = (f: Filter) =>
    f === "Archived"
      ? archivedListings.length
      : listings.filter((l) => f === "All" || l.status === f).length;

  const visible = showingArchived
    ? archivedListings
    : statusFilter
      ? statusListings
      : listings;

  /* ----- Actions ----- */

  // Opens the upload form in edit mode for this property
  const handleEdit = (l: Listing) =>
    router.push({
      pathname: "/landlarddashboard/upload",
      params: { id: l.id },
    } as unknown as Href);

  // Moves the property to the Archived tab (it can be restored from there)
  const showError = (title: string, e: unknown) =>
    showDialog({
      variant: "error",
      title,
      message: getErrorMessage(e),
      primaryLabel: "OK",
    });

  const handleArchive = (l: Listing) =>
    showDialog({
      variant: "warning",
      title: "Archive listing?",
      message: `“${l.title}” will be hidden from renters. You can unarchive it any time.`,
      primaryLabel: "Archive",
      onPrimary: () =>
        archiveProperty.mutate(l.id, {
          onError: (e) => showError("Could not archive", e),
        }),
      secondaryLabel: "Cancel",
    });

  const handleUnarchive = (l: Listing) =>
    unarchiveProperty.mutate(l.id, {
      onError: (e) => showError("Could not unarchive", e),
    });

  const handleDelete = (l: Listing) =>
    showDialog({
      variant: "warning",
      title: "Delete listing?",
      message: `“${l.title}” will be permanently deleted. This can't be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      onPrimary: () =>
        deleteProperty.mutate(l.id, {
          onError: (e) => showError("Could not delete", e),
        }),
      secondaryLabel: "Cancel",
    });

  const handleStatusChange = (id: string, status: Status) => {
    setStatusFor(null);
    changeStatus.mutate(
      { id, status },
      {
        onError: (e) => showError("Could not update status", e),
      },
    );
  };

  // Let the sheet finish closing before opening a pop-up / another sheet
  const afterMenu = (fn: () => void) => {
    setMenuFor(null);
    setTimeout(fn, 300);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={styles.flex} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTitles}>
            <Text style={styles.headerTitle}>My listings</Text>
            <Text style={styles.headerSubtitle}>
              {visible.length} {showingArchived ? "archived" : visible.length === 1 ? "property" : "properties"}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.addButton, pressed && { opacity: 0.9 }]}
            onPress={() =>
              guardUpload(kycStatus, () =>
                router.push("/landlarddashboard/upload" as Href),
              )
            }
            accessibilityLabel="Upload property"
          >
            <Feather name="plus" size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Filters */}
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
          >
            {FILTERS.map((f) => {
              const active = f === filter;
              return (
                <Pressable
                  key={f}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setFilter(f)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {f}
                  </Text>
                  <View style={[styles.countBubble, active && styles.countBubbleActive]}>
                    <Text style={[styles.countText, active && styles.countTextActive]}>
                      {countFor(f)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* List */}
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => refetch()}
              tintColor={ORANGE}
            />
          }
        >
          {isLoading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={ORANGE} />
            </View>
          ) : isError ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {showingArchived ? "Could not load archived listings" : "Could not load your listings"}
              </Text>
              <Text style={styles.emptySub}>{getErrorMessage(error)}</Text>
            </View>
          ) : visible.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Feather name={showingArchived ? "archive" : "home"} size={28} color={ORANGE} />
              </View>
              <Text style={styles.emptyTitle}>
                {showingArchived
                  ? "No archived listings"
                  : filter === "All"
                    ? "No listings yet"
                    : `No ${filter.toLowerCase()} listings`}
              </Text>
              <Text style={styles.emptySub}>
                {showingArchived
                  ? "Listings you archive will show up here."
                  : filter === "All"
                    ? "Tap the + button to upload your first property."
                    : "Try another filter or change a listing’s status."}
              </Text>
            </View>
          ) : (
            visible.map((l) => (
              <ListingCard
                key={l.id}
                listing={l}
                onOpen={() =>
                  router.push({
                    pathname: "/property/mine/[id]",
                    params: { id: l.id },
                  } as unknown as Href)
                }
                onMore={() => setMenuFor(l)}
                onEdit={() => handleEdit(l)}
                onArchive={() => handleArchive(l)}
                onStatus={() => setStatusFor(l)}
                onDelete={() => handleDelete(l)}
                archived={showingArchived}
                onUnarchive={() => handleUnarchive(l)}
              />
            ))
          )}
        </ScrollView>
      </SafeAreaView>

      {/* ⋯ menu */}
      <BottomSheet
        visible={!!menuFor}
        title={menuFor?.title ?? ""}
        onClose={() => setMenuFor(null)}
      >
        {menuFor && (
          <>
            {[
              { icon: "edit-2", label: "Edit listing", run: () => handleEdit(menuFor) },
              { icon: "bar-chart-2", label: "View statistics", run: () => setStatsFor(menuFor) },
              { icon: "refresh-cw", label: "Change status", run: () => setStatusFor(menuFor) },
              { icon: "archive", label: "Archive", run: () => handleArchive(menuFor) },
              { icon: "trash-2", label: "Delete", run: () => handleDelete(menuFor), danger: true },
            ].map((item) => (
              <Pressable
                key={item.label}
                style={styles.sheetOption}
                onPress={() => afterMenu(item.run)}
              >
                <View style={styles.sheetOptionLeft}>
                  <Feather
                    name={item.icon as keyof typeof Feather.glyphMap}
                    size={17}
                    color={item.danger ? t.red : t.text}
                  />
                  <Text style={[styles.sheetOptionText, item.danger && { color: t.red }]}>
                    {item.label}
                  </Text>
                </View>
              </Pressable>
            ))}
          </>
        )}
      </BottomSheet>

      {/* View statistics */}
      <BottomSheet
        visible={!!statsFor}
        title={statsFor?.title ?? "Statistics"}
        onClose={() => setStatsFor(null)}
      >
        {viewStats.isLoading ? (
          <View style={styles.statsLoading}>
            <ActivityIndicator color={ORANGE} />
          </View>
        ) : viewStats.isError ? (
          <Text style={styles.statsEmpty}>{getErrorMessage(viewStats.error)}</Text>
        ) : viewStats.data ? (
          <StatsBody data={viewStats.data} />
        ) : null}
      </BottomSheet>

      {/* Status picker */}
      <BottomSheet
        visible={!!statusFor}
        title="Change status"
        onClose={() => setStatusFor(null)}
      >
        {statusFor &&
          STATUSES.map((s) => {
            const selected = statusFor.status === s;
            return (
              <Pressable
                key={s}
                style={styles.sheetOption}
                onPress={() => handleStatusChange(statusFor.id, s)}
              >
                <Text style={[styles.sheetOptionText, selected && styles.sheetOptionSelected]}>
                  {s}
                </Text>
                {selected && <Feather name="check" size={18} color={ORANGE} />}
              </Pressable>
            );
          })}
      </BottomSheet>

      {dialog}
    </View>
  );
};

export default ManageListings;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  flex: { flex: 1 },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  headerTitles: { flex: 1 },
  headerTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 26,
    color: t.text,
  },
  headerSubtitle: {
    marginTop: 2,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    color: t.muted,
  },
  addButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },

  filters: { paddingHorizontal: 20, paddingBottom: 14, gap: 10 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  filterChipActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  filterText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    color: t.w(0.75),
  },
  filterTextActive: { color: "#FFFFFF" },
  countBubble: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.w(0.12),
  },
  countBubbleActive: { backgroundColor: "rgba(255,255,255,0.28)" },
  countText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 11,
    color: t.w(0.8),
  },
  countTextActive: { color: "#FFFFFF" },

  listContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 28, gap: 14 },

  card: {
    padding: 14,
    borderRadius: 22,
    backgroundColor: t.card,
    borderWidth: 1,
    borderColor: t.cardBorder,
  },
  cardTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardImage: { width: 84, height: 84, borderRadius: 16 },
  cardInfo: { flex: 1 },
  cardTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5 },
  cardLocation: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.muted,
  },
  cardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },
  cardPrice: {
    flexShrink: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 12,
    color: t.accentText,
  },
  moreButton: {
    alignSelf: "flex-start",
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.w(0.08),
  },

  actionsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: t.w(0.08),
  },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: t.w(0.07),
    borderWidth: 1,
    borderColor: t.w(0.1),
  },
  actionBtnDanger: {
    backgroundColor: t.redSoft,
    borderColor: "rgba(248,113,113,0.28)",
  },
  actionText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    color: t.text,
  },
  actionTextDanger: { color: t.red },

  empty: { alignItems: "center", paddingTop: 70, paddingHorizontal: 30 },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,133,0,0.14)",
  },
  emptyTitle: {
    marginTop: 18,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
    color: t.text,
  },
  emptySub: {
    marginTop: 6,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: t.muted,
  },

  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: t.scrim,
  },
  sheet: {
    backgroundColor: t.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  sheetHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.w(0.22),
    marginBottom: 14,
  },
  sheetTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 17,
    color: t.text,
    marginBottom: 8,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 16,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  sheetOptionLeft: { flexDirection: "row", alignItems: "center", gap: 14 },
  sheetOptionText: {
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 15,
    color: t.text,
  },
  sheetOptionSelected: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },

  statsLoading: { paddingVertical: 40, alignItems: "center" },
  statsRow: { flexDirection: "row", gap: 10, marginTop: 6 },
  statTile: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 16,
    alignItems: "center",
    backgroundColor: t.w(0.07),
    borderWidth: 1,
    borderColor: t.w(0.1),
  },
  statValue: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 20,
    color: t.text,
  },
  statLabel: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 11,
    color: t.muted,
    textAlign: "center",
  },
  statsHint: {
    marginTop: 20,
    marginBottom: 10,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 12,
    color: t.muted,
  },
  statsEmpty: {
    paddingVertical: 20,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    color: t.muted,
  },
  barsRow: {
    height: 90,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
  },
  barSlot: { flex: 1, height: "100%", justifyContent: "flex-end" },
  bar: { width: "100%", borderRadius: 3, backgroundColor: ORANGE },
});