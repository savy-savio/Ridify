import { Feather } from "@expo/vector-icons";
import React from "react";
import { StyleSheet, View } from "react-native";
import { AuthScreen, PrimaryButton } from "../../components/auth/auth-ui";
import { goToSignIn } from "../../components/auth/forgot-shell";
import { useTheme } from '@/hooks/use-app-theme'

const PasswordUpdated = () => {
  const { theme: t } = useTheme()
  return (
  <AuthScreen
    title="Password updated"
    subtitle="You can now log in with your new password."
    onBack={goToSignIn}
  >
    <View style={styles.iconWrap}>
      <View style={styles.iconCircle}>
        <Feather name="check" size={40} color={t.green} />
      </View>
    </View>

    <PrimaryButton label="Back to log in" onPress={goToSignIn} />
  </AuthScreen>
)
};

export default PasswordUpdated;

const styles = StyleSheet.create({
  iconWrap: { alignItems: "center", marginTop: 48, marginBottom: 48 },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(74,222,128,0.12)",
    borderWidth: 1,
    borderColor: "rgba(74,222,128,0.35)",
  },
});