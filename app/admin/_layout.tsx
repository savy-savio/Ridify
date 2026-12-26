import { Redirect, Stack } from "expo-router";
import { isAdminRole } from "../../lib/api/values";
import { useAuthStore } from "../../store/auth-store";
import { useUserStore } from "../../store/user-store";

export const unstable_settings = { anchor: "(tabs)" };

export default function AdminLayout() {
  const token = useAuthStore((s) => s.token);
  const role = useUserStore((s) => s.profile?.role);

  // only a signed-in account whose server role is "admin" may see these screens
  if (!token || !isAdminRole(role)) return <Redirect href="/login" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="user/[id]" />
      <Stack.Screen name="property/[id]" />
      <Stack.Screen name="inspections" />
      <Stack.Screen name="jobs" />
      <Stack.Screen name="job/[id]" />
      <Stack.Screen name="rentals" />
      <Stack.Screen name="rental/[id]" />
      <Stack.Screen name="rental-vendor/[id]" />
      <Stack.Screen name="rental-kyc" />
      <Stack.Screen name="rental-kyc/[id]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="personal-information" />
    </Stack>
  );
}