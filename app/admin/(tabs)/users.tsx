import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { Avatar, useC, Card, F, FixedTop, Header, IconBtn, Screen, Search, State, TopActions, dateOf } from "../../../components/admin/ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { User } from "../../../lib/api/admin";
import { useAdmin } from "../../../store/admin-store";
import { useTheme } from '@/hooks/use-app-theme'

export default function UsersScreen() {
  const C = useC()
  const { theme: t } = useTheme()
  const users = useAdmin((s) => s.users);
  const loading = useAdmin((s) => s.loading);
  const error = useAdmin((s) => s.error);
  const load = useAdmin((s) => s.load);
  const removeUser = useAdmin((s) => s.removeUser);

  const [q, setQ] = useState("");
  // pop-up used to confirm deleting an account (it asks for a reason)
  const { show: showDialog, dialog } = useAppDialog();

  const askDelete = (u: User) =>
    showDialog({
      variant: "warning",
      title: "Delete this account?",
      message: `${u.name || "This"}’s account will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      askReason: true,
      reasonPlaceholder: "Reason for deleting (required)",
      errorTitle: "Could not delete account",
      // returns the promise: the button shows a spinner until the server answers
      onPrimary: (reason) => removeUser(u.id, reason ?? ""),
      secondaryLabel: "Cancel",
    });

  // Only real users (never null / id-less entries)
  const all = (Array.isArray(users) ? users : []).filter((u): u is User => !!u && !!u.id);
  const needle = q.trim().toLowerCase();
  const rows = all.filter((u) => `${u.name ?? ""} ${u.email ?? ""} ${u.phone ?? ""}`.toLowerCase().includes(needle));

  return (
    <Screen>
      <FixedTop>
        <Header eyebrow={`${all.length} registered ${all.length === 1 ? "account" : "accounts"}`} title="Users" right={<TopActions />} />
        <Search value={q} onChange={setQ} placeholder="Search users" />
      </FixedTop>
      <FlatList
        data={rows}
        keyExtractor={(u, i) => u?.id ?? String(i)}
        showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28, gap: 12 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.orange} />}
        ListHeaderComponent={<Text style={{ fontFamily: F.b, fontSize: 17, color: C.ink, marginBottom: 2 }}>All users</Text>}
        ListEmptyComponent={<State loading={loading} error={error} empty emptyText={q ? "No users match your search." : "No users have registered yet."} retry={load} children={null} />}
        renderItem={({ item: u }) => (
          <Pressable onPress={() => router.push(`/admin/user/${u.id}` as any)}>
            <Card style={{ padding: 14, gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={u.name ?? ""} image={u.image} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.s, fontSize: 14, color: C.ink }}>{u.name || "Unnamed"}</Text>
                  <Text style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute, marginTop: 1 }}>{u.role ? `${u.role} · ` : ""}Joined {dateOf(u.joinedAt)}</Text>
                </View>
                <IconBtn icon="trash-2" danger onPress={() => askDelete(u)} />
              </View>
              <View style={{ gap: 8, backgroundColor: t.w(0.05), borderRadius: 14, padding: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Feather name="mail" size={13} color={C.orange} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.r, fontSize: 12, color: C.ink }}>{u.email || "—"}</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Feather name="phone" size={13} color={C.orange} />
                  <Text numberOfLines={1} style={{ flex: 1, fontFamily: F.r, fontSize: 12, color: C.ink }}>{u.phone || "—"}</Text>
                </View>
              </View>
            </Card>
          </Pressable>
        )}
      />
      {dialog}
    </Screen>
  );
}