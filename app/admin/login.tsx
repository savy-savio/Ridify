import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getErrorMessage } from "../../lib/api/client";
import { useAdmin } from "../../store/admin-store";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const AdminLogin = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const login = useAdmin((s) => s.login);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const canSubmit = identifier.trim().length > 0 && password.trim().length > 0;

  const handleSignIn = async () => {
    if (!canSubmit || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      // On success the admin screens open automatically
      await login(identifier, password);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace("/login");

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back Button */}
          <Pressable style={styles.backButton} onPress={goBack}>
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>

          {/* Header */}
          <View style={styles.headerContainer}>
            <View style={styles.badge}>
              <Feather name="shield" size={13} color={t.accentText} />
              <Text style={styles.badgeText}>ADMIN</Text>
            </View>
            <Text style={styles.title}>Admin sign in</Text>
            <Text style={styles.subtitle}>
              Sign in to manage KYC, users and listings on Ridify.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email or phone</Text>
              <View style={styles.inputWrapper}>
                <Feather name="mail" size={18} color={t.muted} />
                <TextInput
                  style={styles.input}
                  placeholder="admin@ridify.ng"
                  placeholderTextColor={t.placeholder}
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrapper}>
                <Feather name="lock" size={18} color={t.muted} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor={t.placeholder}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  onSubmitEditing={handleSignIn}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  <Feather
                    name={showPassword ? "eye-off" : "eye"}
                    size={18}
                    color={t.muted}
                  />
                </Pressable>
              </View>
            </View>
          </View>

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {/* Sign in Button */}
          <Pressable
            style={[
              styles.signInButton,
              canSubmit
                ? styles.signInButtonEnabled
                : styles.signInButtonDisabled,
            ]}
            disabled={!canSubmit || submitting}
            onPress={handleSignIn}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.signInButtonText}>Sign in</Text>
            )}
          </Pressable>

          {/* Footer */}
          <View style={styles.footerRow}>
            <View style={styles.secureRow}>
              <Feather name="shield" size={14} color={t.green} />
              <Text style={styles.footerText}>
                Authorized administrators only
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default AdminLogin;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: t.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 40,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.cardBorder,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  headerContainer: {
    marginBottom: 28,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: t.orangeSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    marginBottom: 14,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.accentText,
    letterSpacing: 0.8,
  },
  title: {
    fontSize: 26,
    fontFamily: "PlusJakartaSans-Bold",
    color: t.text,
    marginBottom: 8,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
    lineHeight: 20,
  },
  form: {
    gap: 18,
    marginBottom: 20,
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: t.text,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderColor: t.cardBorder,
    borderRadius: 30,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.text,
    padding: 0,
  },
  errorText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Medium",
    color: t.red,
    textAlign: "center",
    marginBottom: 12,
  },
  signInButton: {
    borderRadius: 50,
    paddingVertical: 16,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },
  signInButtonDisabled: {
    backgroundColor: t.isDark ? t.w(0.2) : "#B0BEC5",
  },
  signInButtonEnabled: {
    backgroundColor: t.primary,
  },
  signInButtonText: {
    fontSize: 16,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: "#FFFFFF",
  },
  footerRow: {
    alignItems: "center",
    marginTop: "auto",
  },
  secureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footerText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Regular",
    color: t.muted,
  },
});
