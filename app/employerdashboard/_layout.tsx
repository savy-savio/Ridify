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
  jobs: "briefcase",
  homes: "home",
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

export default function EmployerDashboardLayout() {
  const { theme: t } = useTheme();
  const { total: unreadChats } = useChatUnread(); // new messages waiting
  const insets = useSafeAreaInsets();
  const { role, setRole } = useRole();

  // The role lives in memory only. If the app is reopened straight on this
  // dashboard, put it back so the rest of the app knows who is signed in.
  useEffect(() => {
    if (role !== "employer") setRole("employer");
  }, [role, setRole]);

  // same sizing as the other tab bars in the app
  const baseTabBarHeight = 52;
  const bottomPadding = insets.bottom + (Platform.OS === "android" ? 20 : 8);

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
      <Tabs.Screen
        name="home"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={ICONS.home} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={ICONS.saved} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          ...chatTabBadge(unreadChats),
          title: "Chats",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={ICONS.chats} color={color} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name={ICONS.profile} color={color} focused={focused} />
          ),
        }}
      />
      {/* Not tabs: still opened from the dashboard (My jobs, Homes) */}
      <Tabs.Screen name="jobs" options={{ href: null }} />
      <Tabs.Screen name="homes" options={{ href: null }} />
      <Tabs.Screen name="artisans" options={{ href: null }} />
      <Tabs.Screen name="rentals" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: { alignItems: "center", justifyContent: "center", gap: 5 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: "transparent" },
  dotActive: { backgroundColor: AUTH.orange },
});
