import { Stack } from "expo-router";
import { KycProvider } from "../../components/artisan/kyc-context";
import { useTheme } from '@/hooks/use-app-theme'

export default function ArtisanLayout() {
  const { theme: t } = useTheme()
  return (
    <KycProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          gestureEnabled: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="personal-information" />
        <Stack.Screen name="skills" />
        <Stack.Screen name="identity" />
        <Stack.Screen
          name="selfie"
          options={{
            presentation: "fullScreenModal",
            animation: "slide_from_bottom",
          }}
        />
        <Stack.Screen name="review" />
        <Stack.Screen name="submitted" options={{ animation: "fade" }} />
      </Stack>
    </KycProvider>
  );
}