import { useTheme } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  Avatar,
  Card,
  F,
  FixedTop,
  Header,
  IconBtn,
  Screen,
  Search,
  State,
  TopActions,
  dateOf,
  useC,
} from "../../../components/admin/ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { User } from "../../../lib/api/admin";
import { useAdmin } from "../../../store/admin-store";

export default function UsersScreen() {
  const C = useC();
  const { theme: t } = useTheme();
  const users = useAdmin((s) => s.users);
  const loading = useAdmin((s) => s.loading);
  const error = useAdmin((s) => s.error);
  const load = useAdmin((s) => s.load);
  const removeUser = useAdmin((s) => s.removeUser);

  const [q, setQ] = useState("");
  const [role, setRole] = useState("All");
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
  const all = (Array.isArray(users) ? users : []).filter(
    (u): u is User => !!u && !!u.id,
  );
  const needle = q.trim().toLowerCase();
  const roles = [
    "All",
    ...Array.from(new Set(all.map((u) => u.role).filter(Boolean) as string[])),
  ];
  const rows = all.filter(
    (u) =>
      (role === "All" || u.role === role) &&
      `${u.name ?? ""} ${u.email ?? ""} ${u.phone ?? ""}`
        .toLowerCase()
        .includes(needle),
  );

  return (
    <Screen>
      <FixedTop>
        <Header
          eyebrow={`${all.length} registered ${all.length === 1 ? "account" : "accounts"}`}
          title="Users"
          right={<TopActions />}
        />
        <Search
          value={q}
          onChange={setQ}
          placeholder="Search name, email or phone"
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            gap: 8,
            paddingHorizontal: 20,
            paddingTop: 12,
          }}
        >
          {roles.map((r) => (
            <Pressable
              key={r}
              onPress={() => setRole(r)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 20,
                backgroundColor: role === r ? C.orange : t.w(0.07),
              }}
            >
              <Text
                style={{
                  fontFamily: F.s,
                  fontSize: 12,
                  textTransform: "capitalize",
                  color: role === r ? "#FFFFFF" : C.ink,
                }}
              >
                {r}{" "}
                {r === "All"
                  ? all.length
                  : all.filter((u) => u.role === r).length}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </FixedTop>
      <FlatList
        data={rows}
        keyExtractor={(u, i) => u?.id ?? String(i)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: 28,
          gap: 12,
        }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            tintColor={C.orange}
          />
        }
        ListHeaderComponent={
          <Text
            style={{
              fontFamily: F.b,
              fontSize: 17,
              color: C.ink,
              marginBottom: 2,
            }}
          >
            {rows.length} {rows.length === 1 ? "user" : "users"}
          </Text>
        }
        ListEmptyComponent={
          <State
            loading={loading}
            error={error}
            empty
            emptyText={
              q
                ? "No users match your search."
                : "No users have registered yet."
            }
            retry={load}
          >
            {null}
          </State>
        }
        renderItem={({ item: u }) => (
          <Pressable onPress={() => router.push(`/admin/user/${u.id}` as any)}>
            <Card style={{ padding: 14, gap: 12 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Avatar name={u.name ?? ""} image={u.image} />
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{ fontFamily: F.s, fontSize: 14, color: C.ink }}
                  >
                    {u.name || "Unnamed"}
                  </Text>
                  <Text
                    style={{
                      fontFamily: F.r,
                      fontSize: 11.5,
                      color: C.mute,
                      marginTop: 1,
                    }}
                  >
                    {u.role ? `${u.role} · ` : ""}Joined {dateOf(u.joinedAt)}
                  </Text>
                </View>
                <IconBtn icon="trash-2" danger onPress={() => askDelete(u)} />
              </View>
              <View
                style={{
                  borderTopWidth: 1,
                  borderTopColor: t.w(0.08),
                  paddingTop: 10,
                  gap: 6,
                }}
              >
                {(
                  [
                    ["mail", u.email],
                    ["phone", u.phone],
                  ] as const
                ).map(([icon, value]) => (
                  <View
                    key={icon}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Feather name={icon} size={13} color={C.mute} />
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        fontFamily: F.r,
                        fontSize: 12,
                        color: C.ink,
                      }}
                    >
                      {value || "—"}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          </Pressable>
        )}
      />
      {dialog}
    </Screen>
  );
}
