import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, {
  forwardRef,
  ReactNode,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputKeyPressEventData,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

/* ----------------------------- Your colors ------------------------------ */
export const AUTH = {
  navy: "#1C2435",
  navyTop: "#2B3652",
  navyBottom: "#111726",
  orange: "#FF8500",
  white: "#FFFFFF",
  muted: "rgba(255,255,255,0.55)",
  placeholder: "rgba(255,255,255,0.35)",
  card: "rgba(255,255,255,0.10)",
  cardBorder: "rgba(255,255,255,0.08)",
  error: "#FF8A80",
};

/* ------------------------------- Helpers -------------------------------- */

/** jude@example.com -> ju***@example.com */
export const maskEmail = (email?: string) => {
  if (!email || !email.includes("@")) return "your email";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}***@${domain}`;
};

/** Goes back, or to the welcome screen when there is nothing to go back to. */
export const goBackSafely = () => {
  if (router.canGoBack()) router.back();
  else router.replace("/welcome" as Href);
};

/* ------------------------------ Background ------------------------------ */

// Fake soft glow: stacked circles that each add a little colour
const Glow = ({
  size,
  color,
  style,
  opacity = 0.018,
}: {
  size: number;
  color: string;
  style: ViewStyle;
  opacity?: number;
}) => (
  <View
    pointerEvents="none"
    style={[{ position: "absolute", width: size, height: size }, style]}
  >
    {Array.from({ length: 12 }).map((_, i) => {
      const d = size * (1 - i / 12);
      return (
        <View
          key={i}
          style={{
            position: "absolute",
            width: d,
            height: d,
            borderRadius: d / 2,
            left: (size - d) / 2,
            top: (size - d) / 2,
            backgroundColor: color,
            opacity,
          }}
        />
      );
    })}
  </View>
);

export const AuthBackground = () => {
  const { theme: th } = useTheme()
  return (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <LinearGradient
      colors={[th.bgTop, th.bg, th.bgBottom]}
      locations={[0, 0.45, 1]}
      style={StyleSheet.absoluteFill}
    />
    <Glow size={420} color={AUTH.orange} style={{ top: -120, right: -170 }} opacity={th.isDark ? 0.018 : 0.03} />
      <Glow size={380} color={th.glowBlue} style={{ top: 330, left: -210 }} opacity={th.glowOpacity} />
  </View>
)
};

/* ------------------------------ Page frame ------------------------------ */

interface AuthScreenProps {
  title: string;
  subtitle?: ReactNode;
  headerRight?: ReactNode;
  /** Replaces the Back button (for screens that can't go back) */
  headerLeft?: ReactNode;
  onBack?: () => void;
  onTitleLongPress?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

/** Dark page with the Back button, heading, your content and an optional bottom footer. */
export const AuthScreen = ({
  title,
  subtitle,
  headerRight,
  headerLeft,
  onBack = goBackSafely,
  onTitleLongPress,
  footer,
  children,
}: AuthScreenProps) => {
  const { theme: th } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <View style={styles.page}>
    <StatusBar style={th.statusBar} backgroundColor={th.bgTop} translucent={false} />
    <AuthBackground />

    <SafeAreaView style={styles.flex} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back + optional right-hand item (e.g. the resend countdown) */}
          <View style={styles.headerRow}>
            {headerLeft ?? (
              <Pressable style={styles.backButton} onPress={onBack} hitSlop={10}>
                <Feather name="arrow-left" size={22} color={th.text} />
                <Text style={styles.backText}>Back</Text>
              </Pressable>
            )}
            {headerRight}
          </View>

          {/* Heading */}
          <Animated.View entering={FadeInDown.duration(450)} style={styles.heading}>
            <Pressable
              onLongPress={onTitleLongPress}
              delayLongPress={1500}
              disabled={!onTitleLongPress}
            >
              <Text style={styles.title}>{title}</Text>
            </Pressable>
            {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(100).duration(450)}>
            {children}
          </Animated.View>

          <View style={styles.flex} />
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  </View>
)
};

/* -------------------------------- Fields -------------------------------- */

interface GlassFieldProps extends TextInputProps {
  label: string;
  error?: string;
  /** Shows the eye icon to hide / show the password */
  password?: boolean;
}

export const GlassField = ({
  label,
  error,
  password,
  style,
  onFocus,
  onBlur,
  ...rest
}: GlassFieldProps) => {
  const { theme: th } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View>
      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}
      >
        <View style={styles.flex}>
          <Text style={styles.fieldLabel}>{label.toUpperCase()}</Text>
          <TextInput
            {...rest}
            style={[styles.fieldInput, style]}
            placeholderTextColor={th.placeholder}
            selectionColor={AUTH.orange}
            secureTextEntry={password ? hidden : rest.secureTextEntry}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
          />
        </View>

        {password && (
          <Pressable hitSlop={10} onPress={() => setHidden((h) => !h)}>
            <Feather
              name={hidden ? "eye" : "eye-off"}
              size={20}
              color={th.w(0.6)}
            />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={styles.fieldErrorText}>{error}</Text>}
    </View>
  );
};

/* ------------------------------ OTP (code) ------------------------------ */

export interface OtpBoxesHandle {
  focusFirst: () => void;
}

interface OtpBoxesProps {
  /** One entry per box, e.g. ['6', '4', '', '', '', ''] */
  value: string[];
  onChange: (next: string[]) => void;
  autoFocus?: boolean;
  hasError?: boolean;
}

export const OtpBoxes = forwardRef<OtpBoxesHandle, OtpBoxesProps>(
  ({ value, onChange, autoFocus, hasError }, ref) => {
  const styles = useThemedStyles(makeStyles)
    const inputs = useRef<Array<TextInput | null>>([]);
    const length = value.length;

    useImperativeHandle(ref, () => ({
      focusFirst: () => inputs.current[0]?.focus(),
    }));

    const handleChange = (text: string, index: number) => {
      const digits = text.replace(/\D/g, "");

      // the whole code was pasted into the first box
      if (index === 0 && digits.length >= length) {
        onChange(digits.slice(0, length).split(""));
        inputs.current[length - 1]?.focus();
        return;
      }

      const digit = digits.slice(-1);
      const next = [...value];
      next[index] = digit;
      onChange(next);
      if (digit && index < length - 1) inputs.current[index + 1]?.focus();
    };

    const handleKeyPress = (
      e: NativeSyntheticEvent<TextInputKeyPressEventData>,
      index: number,
    ) => {
      if (e.nativeEvent.key === "Backspace" && !value[index] && index > 0) {
        const next = [...value];
        next[index - 1] = "";
        onChange(next);
        inputs.current[index - 1]?.focus();
      }
    };

    return (
      <View style={styles.otpRow}>
        {value.map((digit, index) => (
          <TextInput
            key={index}
            ref={(r) => {
              inputs.current[index] = r;
            }}
            style={[
              styles.otpBox,
              !!digit && styles.otpBoxFilled,
              hasError && styles.otpBoxError,
            ]}
            value={digit}
            onChangeText={(t) => handleChange(t, index)}
            onKeyPress={(e) => handleKeyPress(e, index)}
            keyboardType="number-pad"
            maxLength={index === 0 ? length : 2}
            textAlign="center"
            selectionColor={AUTH.orange}
            autoFocus={autoFocus && index === 0}
            textContentType={index === 0 ? "oneTimeCode" : undefined}
          />
        ))}
      </View>
    );
  },
);
OtpBoxes.displayName = "OtpBoxes";

/* ------------------------------- Buttons -------------------------------- */

export const PrimaryButton = ({
  label,
  onPress,
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) => {
  const { theme: th } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <Pressable
    style={({ pressed }) => [
      styles.primaryButton,
      (disabled || loading) && styles.primaryButtonDisabled,
      pressed && styles.pressed,
    ]}
    onPress={onPress}
    disabled={disabled || loading}
  >
    {loading ? (
      <ActivityIndicator color={th.onBtn} />
    ) : (
      <Text style={styles.primaryText}>{label.toUpperCase()}</Text>
    )}
  </Pressable>
)
};

export const GlassButton = ({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: ReactNode;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <Pressable
    style={({ pressed }) => [styles.glassButton, pressed && styles.pressed]}
    onPress={onPress}
  >
    {icon}
    <Text style={styles.glassText}>{label.toUpperCase()}</Text>
  </Pressable>
)
};

export const OrDivider = () => {
  const styles = useThemedStyles(makeStyles)
  return <Text style={styles.or}>OR</Text>
};

export const FormError = ({ message }: { message?: string }) =>
  {
  const styles = useThemedStyles(makeStyles)
  return message ? <Text style={styles.formError}>{message}</Text> : null
};

/** "Dont have an account? Sign up" */
export const AuthFooter = ({
  text,
  linkText,
  onPress,
}: {
  text: string;
  linkText: string;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <View style={styles.footer}>
    <Text style={styles.footerText}>
      {text}{" "}
      <Text style={styles.footerLink} onPress={onPress}>
        {linkText}
      </Text>
    </Text>
  </View>
)
};

/* ---------------------------- Resend countdown --------------------------- */

const BADGE = 44;
const BADGE_R = 20;
const BADGE_C = 2 * Math.PI * BADGE_R;

/** Round badge with a ring that empties as the seconds run out. */
export const CountdownBadge = ({
  seconds,
  total,
}: {
  seconds: number;
  total: number;
}) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <View style={styles.badge}>
    <Svg width={BADGE} height={BADGE} style={StyleSheet.absoluteFill}>
      <Circle
        cx={BADGE / 2}
        cy={BADGE / 2}
        r={BADGE_R}
        stroke={AUTH.orange}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={BADGE_C}
        strokeDashoffset={BADGE_C * (1 - Math.max(0, seconds) / total)}
        rotation={-90}
        origin={`${BADGE / 2}, ${BADGE / 2}`}
      />
    </Svg>
    <Text style={styles.badgeText}>{seconds}s</Text>
  </View>
)
};

/* ------------------------------- Google icon ----------------------------- */

export const GoogleIcon = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 48 48">
    <Path
      fill="#FFC107"
      d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
    />
    <Path
      fill="#FF3D00"
      d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
    />
    <Path
      fill="#4CAF50"
      d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
    />
    <Path
      fill="#1976D2"
      d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
    />
  </Svg>
);

/* -------------------------------- Styles -------------------------------- */

const makeStyles = (th: AppTheme) =>
  StyleSheet.create({
  flex: { flex: 1 },
  page: { flex: 1, backgroundColor: th.bg },

  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 20,
  },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 44,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backText: {
    color: th.text,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 17,
  },

  heading: { marginTop: 22 },
  title: {
    color: th.text,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 32,
    lineHeight: 40,
  },
  subtitle: {
    marginTop: 6,
    color: th.w(0.55),
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
    lineHeight: 22,
  },

  field: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: th.fill,
    borderWidth: 1,
    borderColor: th.w(0.08),
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  fieldFocused: { borderColor: th.w(0.35) },
  fieldError: { borderColor: th.red },
  fieldLabel: {
    color: th.w(0.85),
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 12,
    letterSpacing: 1.2,
  },
  fieldInput: {
    marginTop: 6,
    minHeight: 24,
    padding: 0,
    color: th.text,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 17,
  },
  fieldErrorText: {
    marginTop: 6,
    marginLeft: 6,
    color: th.red,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 12,
  },

  otpRow: { flexDirection: "row", gap: 10 },
  otpBox: {
    flex: 1,
    height: 64,
    borderRadius: 16,
    backgroundColor: th.w(0.05),
    borderWidth: 1,
    borderColor: th.w(0.12),
    color: th.text,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 22,
    padding: 0,
  },
  otpBoxFilled: {
    backgroundColor: th.w(0.14),
    borderColor: th.w(0.3),
  },
  otpBoxError: { borderColor: th.red },

  primaryButton: {
    height: 56,
    borderRadius: 28,
    backgroundColor: th.btn,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonDisabled: { opacity: 0.55 },
  primaryText: {
    color: th.onBtn,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    letterSpacing: 2,
  },

  glassButton: {
    height: 56,
    borderRadius: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: th.isDark ? "rgba(0,0,0,0.3)" : th.card,
    borderWidth: 1,
    borderColor: th.w(0.08),
  },
  glassText: {
    color: th.text,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    letterSpacing: 1.6,
  },

  or: {
    alignSelf: "center",
    marginVertical: 22,
    color: th.w(0.75),
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
  },

  formError: {
    marginTop: 14,
    color: th.red,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 13,
    textAlign: "center",
  },

  footer: { alignItems: "center", paddingTop: 28, paddingBottom: 8 },
  footerText: {
    color: th.text,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
  },
  footerLink: {
    color: th.accentText,
    fontFamily: "PlusJakartaSans-SemiBold",
    textDecorationLine: "underline",
  },

  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: BADGE / 2,
    backgroundColor: th.w(0.12),
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: th.text,
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 12,
  },

  pressed: { opacity: 0.8 },
});
