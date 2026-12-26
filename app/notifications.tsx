import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Skeleton, SkeletonGroup } from "../components/ui/skeleton";
import { getErrorMessage } from "../lib/api/client";
import { AppNotification, notificationApi } from "../lib/api/notification";
import {
  flattenNotifications,
  notificationKeys,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from "../lib/api/queries/notification";
import { rentalRequestApi } from "../lib/api/rentalRequest";

/** "just now", "5 min ago", "3 h ago", "2 d ago", then the date */
const timeAgo = (iso: string) => {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const sec = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} d ago`;
  return new Date(iso).toLocaleDateString();
};

type FeatherName = keyof typeof Feather.glyphMap;

/** Icon + colour group for each notification type */
const makeTypeStyles = (th: AppTheme) => {
  const orange = { bg: th.orangeSoft, color: th.accentText };
  const blue = { bg: th.blueSoft, color: th.blue };
  const green = { bg: th.greenSoft, color: th.green };
  const map: Record<string, { icon: FeatherName; bg: string; color: string }> =
    {
      job: { icon: "briefcase", ...orange },
      application: { icon: "briefcase", ...orange },
      property: { icon: "home", ...blue },
      inspection: { icon: "calendar", ...green },
      message: { icon: "message-circle", ...blue },
      chat: { icon: "message-circle", ...blue },
      verified: { icon: "shield", ...green },
      kyc: { icon: "shield", ...green },
      rental: { icon: "package", ...orange },
      request: { icon: "calendar", ...green },
      rentalrequest: { icon: "calendar", ...green },
    };
  return (type: string) =>
    map[type?.toLowerCase()] ?? { icon: "bell" as FeatherName, ...orange };
};

/** true for "someone asked to rent your item" and "your request was accepted / declined" */
const isRentalRequest = (n: AppNotification) => {
  const kind = (n.idType ?? "").toLowerCase();
  const type = (n.type ?? "").toLowerCase();
  if (kind.includes("request") || type.includes("request")) return true;
  // a plain "rental" notification whose words talk about a request
  return (
    (type === "rental" || type === "rentals") &&
    /request/i.test(`${n.title} ${n.message}`)
  );
};

/**
 * The request page needs to know if I am the owner or the renter.
 * The owner can read it from the "requests on my listings" call, the renter cannot,
 * so try that first and fall back to renter.
 */
const requestHref = async (id: string): Promise<Href> => {
  let as: "owner" | "renter" = "renter";
  try {
    await rentalRequestApi.receivedOne(id);
    as = "owner";
  } catch {
    as = "renter";
  }
  return `/rentals/request-details?id=${encodeURIComponent(id)}&as=${as}` as Href;
};

/** Where tapping a notification should go (null = just mark it read) */
const destinationFor = (n: AppNotification): Href | null => {
  if (!n.id) return null;
  const kind = (n.idType ?? "").toLowerCase();
  const type = (n.type ?? "").toLowerCase();
  // rentals: a listing (/rentals/{id}); a request is handled in openRequest() below
  if (
    !isRentalRequest(n) &&
    (kind === "rentalid" || type === "rental" || type === "rentals")
  )
    return `/rentals/${n.id}` as Href;
  if (kind === "jobid" || type === "job") return `/jobs/${n.id}` as Href;
  if (kind === "applicationid") return `/jobs/application/${n.id}` as Href;
  if (kind === "propertyid" || type === "property")
    return `/property/${n.id}` as Href;
  if (kind === "inspectionid" || type === "inspection")
    return `/inspections/${n.id}` as Href;
  if (kind === "chatid" || type === "chat" || type === "message")
    return {
      pathname: "/chats/[id]",
      params: { id: n.id, conversationId: n.id },
    } as Href;
  return null;
};

const Notifications = () => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const typeStyle = useMemo(() => makeTypeStyles(th), [th]);
  const qc = useQueryClient();

  const query = useNotifications();
  const unreadQuery = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const [refreshing, setRefreshing] = useState(false);

  const items = useMemo(() => flattenNotifications(query.data), [query.data]);
  const unreadCount = unreadQuery.data ?? items.filter((n) => !n.isRead).length;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([query.refetch(), unreadQuery.refetch()]);
    setRefreshing(false);
  }, [query, unreadQuery]);

  const [opening, setOpening] = useState<string | null>(null);
  const handlePress = async (n: AppNotification) => {
    if (opening) return;
    if (!n.isRead) markRead.mutate(n._id);
    if (n.id && isRentalRequest(n)) {
      setOpening(n._id);
      try {
        router.push(await requestHref(n.id));
      } finally {
        setOpening(null);
      }
      return;
    }
    const href = destinationFor(n);
    if (href) router.push(href);
  };

  // The API marks one at a time, so mark every unread one that is loaded
  const markAllRead = async () => {
    const unread = items.filter((n) => !n.isRead);
    await Promise.allSettled(
      unread.map((n) => notificationApi.markRead(n._id)),
    );
    qc.invalidateQueries({ queryKey: notificationKeys.all });
  };

  const renderItem = ({ item: n }: { item: AppNotification }) => {
    const t = typeStyle(n.type);
    return (
      <Pressable style={styles.card} onPress={() => handlePress(n)}>
        <View style={[styles.iconCircle, { backgroundColor: t.bg }]}>
          <Feather name={t.icon} size={16} color={t.color} />
        </View>

        <View style={styles.cardContent}>
          <View style={styles.titleRow}>
            <Text style={styles.cardTitle}>{n.title}</Text>
            {!n.isRead && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.cardBody}>{n.message}</Text>
          <Text style={styles.cardTime}>{timeAgo(n.createdAt)}</Text>
        </View>
      </Pressable>
    );
  };

  const renderEmpty = () => {
    if (query.isLoading) {
      return (
        <SkeletonGroup label="Loading notifications" style={{ gap: 12 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.card}>
              <Skeleton width={40} height={40} radius={20} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width="55%" height={13} />
                <Skeleton width="90%" height={11} />
                <Skeleton width="25%" height={10} />
              </View>
            </View>
          ))}
        </SkeletonGroup>
      );
    }
    if (query.isError) {
      return (
        <View style={styles.errorBox}>
          <Feather name="wifi-off" size={28} color={th.faint} />
          <Text style={styles.emptyTitle}>
            Couldn&apos;t load notifications
          </Text>
          <Text style={styles.emptySub}>{getErrorMessage(query.error)}</Text>
          <Pressable onPress={() => query.refetch()} hitSlop={8}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.empty}>
        <Feather name="bell-off" size={28} color={th.faint} />
        <Text style={styles.emptyTitle}>No notifications yet</Text>
        <Text style={styles.emptySub}>
          We&apos;ll let you know when something happens.
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <StatusBar
        style={th.statusBar}
        backgroundColor={th.card}
        translucent={false}
      />

      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Feather name="chevron-left" size={20} color={th.text} />
        </Pressable>
        <View style={styles.headerTitles}>
          <Text style={styles.title}>Notifications</Text>
          <Text style={styles.subtitle}>
            {unreadCount === 0
              ? "You're all caught up"
              : `${unreadCount} unread`}
          </Text>
        </View>
        {unreadCount > 0 && items.length > 0 && (
          <Pressable onPress={markAllRead} hitSlop={8}>
            <Text style={styles.markAll}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(n) => n._id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={
          query.isFetchingNextPage ? (
            <ActivityIndicator
              style={styles.footerLoader}
              color={th.accentText}
            />
          ) : null
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage)
            query.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={th.accentText}
          />
        }
      />
    </SafeAreaView>
  );
};

export default Notifications;

const makeStyles = (th: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: th.bg },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 16,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: th.card,
      borderWidth: 1,
      borderColor: th.divider,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOpacity: 0.06,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    headerTitles: { flex: 1 },
    title: { fontSize: 18, fontFamily: "PlusJakartaSans-Bold", color: th.text },
    subtitle: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
    },
    markAll: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.accentText,
    },

    list: {
      paddingHorizontal: 20,
      paddingBottom: 32,
      gap: 14,
    },

    card: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      backgroundColor: th.card,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: th.cardBorder,
      paddingHorizontal: 14,
      paddingVertical: 16,
      shadowColor: "#001D40",
      shadowOpacity: 0.06,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    iconCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
    },
    cardContent: { flex: 1, gap: 3 },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    cardTitle: {
      flexShrink: 1,
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: "#F57C00",
    },
    cardBody: {
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.textSoft,
    },
    cardTime: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      marginTop: 2,
    },

    footerLoader: { paddingVertical: 18 },
    errorBox: { alignItems: "center", paddingTop: 100, gap: 10 },
    retry: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.accentText,
    },

    empty: {
      alignItems: "center",
      paddingTop: 100,
      gap: 8,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
      marginTop: 4,
    },
    emptySub: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      textAlign: "center",
      paddingHorizontal: 40,
    },
  });
