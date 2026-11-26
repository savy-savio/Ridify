import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useC, F, IconBtn, Screen, Segments, agoOf } from "../../components/admin/ui";
import { getErrorMessage } from "../../lib/api/client";
import { AppNotification, notificationApi } from "../../lib/api/notification";
import {
  flattenNotifications,
  notificationKeys,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from "../../lib/api/queries/notification";
import { useTheme } from "@/hooks/use-app-theme";

type FeatherName = keyof typeof Feather.glyphMap;

/** Where tapping a notification goes in the admin app (null = just mark it read) */
const destinationFor = (n: AppNotification): string | null => {
  const kind = (n.idType ?? "").toLowerCase();
  const type = (n.type ?? "").toLowerCase();
  if (type === "kyc" || type === "verified" || kind === "kycid") return "/admin/kyc";
  if (!n.id) return null;
  if (kind === "jobid" || type === "job") return `/admin/job/${n.id}`;
  if (kind === "propertyid" || type === "property") return `/admin/property/${n.id}`;
  if (kind === "userid" || type === "user") return `/admin/user/${n.id}`;
  if (kind === "inspectionid" || type === "inspection") return "/admin/inspections";
  return null;
};

export default function Notifications() {
  const C = useC();
  const { theme: t } = useTheme();
  const qc = useQueryClient();

  const query = useNotifications();
  const unreadQuery = useUnreadNotificationCount();
  const markRead = useMarkNotificationRead();
  const [tab, setTab] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const look = useMemo(() => {
    const orange = { bg: C.orangeSoft, fg: C.orange };
    const chip = { bg: C.chip, fg: C.ink };
    const green = { bg: C.greenSoft, fg: C.green };
    const map: Record<string, { icon: FeatherName; bg: string; fg: string }> = {
      job: { icon: "briefcase", ...orange },
      kyc: { icon: "shield", ...orange },
      verified: { icon: "check", ...green },
      property: { icon: "home", ...chip },
      user: { icon: "users", ...green },
      inspection: { icon: "calendar", ...chip },
    };
    return (type: string) => map[type?.toLowerCase()] ?? { icon: "bell" as FeatherName, ...orange };
  }, [C]);

  const items = useMemo(() => flattenNotifications(query.data), [query.data]);
  const unreadItems = items.filter((n) => !n.isRead);
  const rows = tab === "unread" ? unreadItems : items;
  const unreadCount = unreadQuery.data ?? unreadItems.length;

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([query.refetch(), unreadQuery.refetch()]);
    setRefreshing(false);
  }, [query, unreadQuery]);

  // The API marks one at a time, so mark every unread one that is loaded
  const markAllRead = async () => {
    await Promise.allSettled(unreadItems.map((n) => notificationApi.markRead(n._id)));
    qc.invalidateQueries({ queryKey: notificationKeys.all });
  };

  const open = (n: AppNotification) => {
    if (!n.isRead) markRead.mutate(n._id);
    const href = destinationFor(n);
    if (href) router.push(href as any);
  };

  const renderEmpty = () => {
    if (query.isLoading) {
      return <ActivityIndicator style={{ padding: 40 }} color={C.orange} />;
    }
    if (query.isError) {
      return (
        <View style={{ alignItems: "center", padding: 40, gap: 8 }}>
          <Text style={{ fontFamily: F.b, fontSize: 14, color: C.ink }}>Couldn&apos;t load notifications</Text>
          <Text style={{ fontFamily: F.r, fontSize: 12, color: C.mute, textAlign: "center" }}>{getErrorMessage(query.error)}</Text>
          <Pressable onPress={() => query.refetch()} hitSlop={8}>
            <Text style={{ fontFamily: F.s, fontSize: 13, color: C.orange }}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <Text style={{ fontFamily: F.m, fontSize: 13, color: C.mute, textAlign: "center", padding: 40 }}>
        {tab === "unread" ? "You are all caught up." : "No notifications yet."}
      </Text>
    );
  };

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 14 }}>
        <IconBtn icon="chevron-left" size={40} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: F.s, fontSize: 10.5, color: C.mute }}>Activity center</Text>
          <Text style={{ fontFamily: F.m, fontSize: 22, color: C.ink }}>Notifications</Text>
        </View>
        {unreadCount > 0 && items.length > 0 && (
          <Pressable onPress={markAllRead} hitSlop={8}>
            <Text style={{ fontFamily: F.s, fontSize: 11.5, color: C.orange }}>Mark all read</Text>
          </Pressable>
        )}
      </View>

      <View style={{ backgroundColor: C.navy, borderRadius: 22, marginHorizontal: 20, padding: 18, flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 }}>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: C.orange, alignItems: "center", justifyContent: "center" }}>
          <Feather name="bell" size={20} color="#fff" />
        </View>
        <View>
          <Text style={{ fontFamily: F.b, fontSize: 14.5, color: "#FFFFFF" }}>
            {unreadCount} unread update{unreadCount === 1 ? "" : "s"}
          </Text>
          <Text style={{ fontFamily: F.r, fontSize: 11.5, color: "rgba(255,255,255,0.7)" }}>Stay on top of your platform activity.</Text>
        </View>
      </View>

      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { key: "all", label: "All", count: query.data?.pages[0]?.total ?? items.length },
          { key: "unread", label: "Unread", count: unreadCount },
        ]}
      />

      <FlatList
        data={rows}
        keyExtractor={(n) => n._id}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={query.isFetchingNextPage ? <ActivityIndicator style={{ paddingVertical: 18 }} color={C.orange} /> : null}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.orange} />}
        renderItem={({ item: n }) => {
          const { icon, bg, fg } = look(n.type);
          const fresh = !n.isRead;
          return (
            <Pressable
              onPress={() => open(n)}
              style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderColor: C.line, backgroundColor: fresh ? (t.isDark ? "rgba(255,133,0,0.12)" : "#FFF7F0") : t.card }}
            >
              <View style={{ width: 42, height: 42, borderRadius: 13, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
                <Feather name={icon} size={18} color={fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.b, fontSize: 13, color: C.ink }}>{n.title}</Text>
                <Text style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute, marginTop: 2 }}>{n.message}</Text>
                <Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.faint, marginTop: 4 }}>{agoOf(n.createdAt)}</Text>
              </View>
              {fresh && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.orange }} />}
              <Feather name="chevron-right" size={16} color={C.mute} />
            </Pressable>
          );
        }}
      />
    </Screen>
  );
}