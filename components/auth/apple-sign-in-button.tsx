import { useEffect, useState } from "react";
import { View } from "react-native";
import { useTheme } from "@/hooks/use-app-theme";
import { useAppleSignIn } from "../../hooks/use-apple-sign-in";
import { getAppleAuth } from "../../lib/api/apple-auth";
import { FormError } from "./auth-ui";

export default function AppleSignInButton({ mode = "signin" }: { mode?: "signin" | "signup" }) {
  const { theme: t } = useTheme();
  const apple = useAppleSignIn();
  const Apple = getAppleAuth();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!Apple) return;
    Apple.isAvailableAsync()
      .then(setAvailable)
      .catch(() => setAvailable(false));
  }, [Apple]);

  // Android, or an iPhone where Apple sign-in isn't available: show nothing
  if (!Apple || !available) return null;

  return (
    <View style={{ marginTop: 12 }}>
      <Apple.AppleAuthenticationButton
        buttonType={
          mode === "signup"
            ? Apple.AppleAuthenticationButtonType.SIGN_UP
            : Apple.AppleAuthenticationButtonType.SIGN_IN
        }
        buttonStyle={
          t.isDark
            ? Apple.AppleAuthenticationButtonStyle.WHITE
            : Apple.AppleAuthenticationButtonStyle.BLACK
        }
        cornerRadius={27}
        style={{ height: 54 }}
        onPress={apple.signIn}
      />
      <FormError message={apple.error} />
    </View>
  );
}