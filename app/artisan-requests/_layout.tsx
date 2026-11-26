import { Stack } from "expo-router";

// Keeps these screens in their own stack, so "index" is always the screen
// underneath (back from a detail page, or a deep link, lands on the list).
export const unstable_settings = { initialRouteName: "index" };

export default function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
