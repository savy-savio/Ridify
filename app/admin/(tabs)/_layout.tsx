import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH } from "../../../components/auth/auth-ui";
import { useAdmin } from "../../../store/admin-store";
import { useTheme } from '@/hooks/use-app-theme'

const ICONS: Record<string, keyof typeof Feather.glyphMap> = {
  index: "grid",
  kyc: "shield",
  users: "users",
  properties: "home",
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

export default function AdminTabs() {
  const { theme: t } = useTheme()
  const load = useAdmin((s) => s.load);
  useEffect(() => { load(); }, [load]);

  const insets = useSafeAreaInsets();

  // Same sizing as the tab bar normal users and landlords have
  const baseTabBarHeight = 52;
  const bottomPadding = insets.bottom + (Platform.OS === "android" ? 20 : 8);

  const tab = (name: string, title: string) => (
    <Tabs.Screen
      name={name}
      options={{
        title,
        tabBarIcon: ({ color, focused }) => (
          <TabIcon name={ICONS[name]} color={color} focused={focused} />
        ),
      }}
    />
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.bg },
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
      {tab("index", "Overview")}
      {tab("kyc", "KYC")}
      {tab("users", "Users")}
      {tab("properties", "Properties")}
      {tab("profile", "Profile")}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "transparent",
  },
  dotActive: {
    backgroundColor: AUTH.orange,
  },
});