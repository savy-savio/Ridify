import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useTheme } from '@/hooks/use-app-theme'

export default function AuthLayout() {
  const { theme: t } = useTheme()
  return (
    <>
      {/* <StatusBar style="dark" /> */}

      <Stack
        screenOptions={{
          headerShown: false,
          animation: "slide_from_right",
          gestureEnabled: false,
          contentStyle: {
            backgroundColor: t.bg,
          },
        }}
      >
        <Stack.Screen
          name="welcome"
          options={{
            animation: "fade",
            contentStyle: { backgroundColor: t.bg },
          }}
        />
        <Stack.Screen name="login" />
        <Stack.Screen name="create-account" />
        <Stack.Screen name="verify" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="reset-code" />
        <Stack.Screen name="new-password" />
        <Stack.Screen name="password-updated" />
      </Stack>
    </>
  );
}