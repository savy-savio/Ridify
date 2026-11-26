import { Stack } from "expo-router";
import { useTheme } from '@/hooks/use-app-theme'

const RoleLayout = () => {
  const { theme: t } = useTheme()
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Slides in from the right, and slides back out the same way on Back
        animation: "slide_from_right",
        gestureEnabled: true, // swipe from the edge to go back (iOS)
        // matches the dark screens, so there is no white flash while sliding
        contentStyle: {
          backgroundColor: t.bg,
        },
      }}
    >
      {/* First screen of this flow: nothing to swipe back to */}
      <Stack.Screen name="selection" options={{ gestureEnabled: false }} />
    </Stack>
  );
};

export default RoleLayout;