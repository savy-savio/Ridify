import { Stack } from "expo-router";
import { VerificationProvider } from "../../components/employer/verification-context";
import { useTheme } from '@/hooks/use-app-theme'

export default function EmployerLayout() {
  const { theme: t } = useTheme()
  return (
    <VerificationProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          gestureEnabled: false,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: t.bg },
        }}
      >
        <Stack.Screen name="personal-information" />
        <Stack.Screen name="organisation" />
        <Stack.Screen name="documents" />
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
    </VerificationProvider>
  );
}
