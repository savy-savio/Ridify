import { useTheme } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH } from "../../components/auth/auth-ui";
import { chatTabBadge, useChatUnread } from "../../lib/use-chat-unread";
import { useRole } from "../context/rolecontext";

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  home: "grid",
  saved: "heart",
  chats: "message-circle",
  profile: "user",
};

const TabIcon = ({
  name,
  color,
  focused,
}: {
  name: keyof typeof Feather.glyphMap;
  color: string;
  focused: boolean;
}) => (
  <View style={styles.iconWrapper}>
    <Feather name={name} size={22} color={color} />
    <View style={[styles.dot, focused && styles.dotActive]} />
  </View>
);

export default function ArtisanDashboardLayout() {
  const { theme: t } = useTheme();
  const { total: unreadChats } = useChatUnread(); // new messages waiting
  const insets = useSafeAreaInsets();
  const { role, setRole } = useRole();

  // The role lives in memory only. If the app is reopened straight on this
  // dashboard, put it back so the rest of the app knows who is signed in.
  useEffect(() => {
    if (role !== "artisan") setRole("artisan");
  }, [role, setRole]);

  // same sizing as the other tab bars in the app
  const baseTabBarHeight = 52;
  const bottomPadding = insets.bottom + (Platform.OS === "android" ? 20 : 8);

  const tab = (name: string, title: string) => (
    <Tabs.Screen
      key={name}
      name={name}
      options={{
        title,
        ...(name === "chats" ? chatTabBadge(unreadChats) : {}),
        tabBarIcon: ({ color, focused }) => (
          <TabIcon name={ICONS[name]} color={color} focused={focused} />
        ),
      }}
    />
  );

  return (
    <Tabs
      // Back goes to the tab you came from, not always to the first tab
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: AUTH.orange,
        tabBarInactiveTintColor: t.w(0.5),
        tabBarShowLabel: true,
        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: "PlusJakartaSans-SemiBold",
          marginTop: 2,
        },
        tabBarItemStyle: { paddingTop: 4 },
        tabBarStyle: {
          backgroundColor: t.tabBar,
          borderTopWidth: 1,
          borderTopColor: t.w(0.08),
          height: baseTabBarHeight + bottomPadding,
          paddingTop: 10,
          paddingBottom: bottomPadding,
        },
      }}
    >
      {tab("home", "Dashboard")}
      {tab("saved", "Saved")}
      {tab("chats", "Chats")}
      {tab("profile", "Profile")}

      {/* Not tabs: opened from the dashboard ("See more", the advert banner and the tiles).
          The bottom bar stays visible on them. */}
      <Tabs.Screen name="jobs" options={{ href: null }} />
      <Tabs.Screen name="homes" options={{ href: null }} />
      <Tabs.Screen name="rentals" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: { alignItems: "center", justifyContent: "center", gap: 5 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "transparent" },
  dotActive: { backgroundColor: AUTH.orange },
});
