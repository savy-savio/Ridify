import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useAppDialog } from "../../components/ui/app-dialog";
import { useAppleSignIn } from "../../hooks/use-apple-sign-in";
import { useGoogleSignIn } from "../../hooks/use-google-sign-in";

/* ----------------------------- Your colors ------------------------------ */
const NAVY = "#1C2435";
const ORANGE = "#FF8500";
const WHITE = "#FFFFFF";

// The photo shown (blurred) behind everything. Swap for onboarding2/3 if you prefer.
const BACKGROUND = require("../../assets/onboarding/onboarding1.jpg");

// Official Google "G" mark
const GoogleIcon = ({ size = 20 }: { size?: number }) => (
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

const Welcome = () => {
  const insets = useSafeAreaInsets();
  const { show: showDialog, dialog } = useAppDialog();
  const apple = useAppleSignIn();
  const google = useGoogleSignIn();

  // Show any Apple sign-in problem in a dialog
  useEffect(() => {
    if (!apple.error) return;
    showDialog({
      variant: "error",
      title: "Apple sign-in",
      message: apple.error,
      primaryLabel: "OK",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apple.error]);

  // Show any Google sign-in problem in a dialog
  useEffect(() => {
    if (!google.error) return;
    showDialog({
      variant: "error",
      title: "Google sign-in",
      message: google.error,
      primaryLabel: "OK",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [google.error]);

  // Slow zoom-out on the blurred background
  const zoom = useSharedValue(1.15);
  useEffect(() => {
    zoom.set(withTiming(1, { duration: 1800, easing: Easing.out(Easing.cubic) }));
  }, [zoom]);
  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ scale: zoom.get() }],
  }));

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={NAVY} translucent={false} />

      {/* Blurred photo + dark navy tint */}
      <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
        <Image
          source={BACKGROUND}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          blurRadius={16}
        />
      </Animated.View>
      <LinearGradient
        colors={["rgba(28,36,53,0.78)", "rgba(28,36,53,0.88)", "rgba(14,19,31,0.97)"]}
        style={StyleSheet.absoluteFill}
      />

      {/* Screen label */}
      <Animated.Text
        entering={FadeIn.delay(200).duration(500)}
        style={[styles.screenLabel, { marginTop: insets.top + 18 }]}
      >
        Login
      </Animated.Text>

      {/* Logo + name */}
      <View style={styles.brand}>
        <Animated.View entering={ZoomIn.delay(150).duration(550)} style={styles.logoShadow}>
          <Image
            source={require("../../assets/images/icon.png")}
            style={styles.logo}
            resizeMode="cover"
          />
        </Animated.View>

        <Animated.Text
          entering={FadeInDown.delay(300).duration(550)}
          style={styles.appName}
        >
          Ridify
        </Animated.Text>
        <Animated.Text
          entering={FadeInDown.delay(380).duration(550)}
          style={styles.welcomeText}
        >
          Welcome to Ridify, Sign in to continue
        </Animated.Text>
      </View>

      {/* Social buttons */}
      <Animated.View
        entering={FadeInDown.delay(480).duration(550)}
        style={styles.social}
      >
        <Pressable
          style={({ pressed }) => [styles.glassButton, pressed && styles.pressed]}
          onPress={google.signIn}
          disabled={google.loading}
        >
          <GoogleIcon size={20} />
          <Text style={styles.glassText}>
            {google.loading ? "CONNECTING…" : "CONTINUE WITH GOOGLE"}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.glassButton, pressed && styles.pressed]}
          onPress={apple.signIn}
          disabled={apple.loading}
        >
          <Ionicons name="logo-apple" size={22} color={WHITE} />
          <Text style={styles.glassText}>CONTINUE WITH APPLE</Text>
        </Pressable>
      </Animated.View>

      <Animated.Text
        entering={FadeIn.delay(650).duration(500)}
        style={styles.or}
      >
        OR
      </Animated.Text>

      <View style={{ flex: 1 }} />

      {/* Password sign-in + sign up */}
      <Animated.View
        entering={FadeInDown.delay(750).duration(550)}
        style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
      >
        <Pressable
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryText}>SIGN IN WITH PASSWORD</Text>
        </Pressable>

        <Text style={styles.footerText}>
          {"Don't have an account? "}
          <Text style={styles.footerLink} onPress={() => router.push("/create-account")}>
            Sign up
          </Text>
        </Text>
      </Animated.View>

      {dialog}
    </View>
  );
};

export default Welcome;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NAVY,
  },

  screenLabel: {
    marginLeft: 24,
    color: WHITE,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 18,
  },

  brand: {
    alignItems: "center",
    marginTop: 54,
    paddingHorizontal: 32,
  },
  logoShadow: {
    width: 84,
    height: 84,
    borderRadius: 22,
    backgroundColor: WHITE,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  logo: {
    width: 84,
    height: 84,
    borderRadius: 22,
  },
  appName: {
    marginTop: 18,
    color: WHITE,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 32,
    letterSpacing: 0.5,
  },
  welcomeText: {
    marginTop: 8,
    color: "rgba(255,255,255,0.6)",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    textAlign: "center",
  },

  social: {
    marginTop: 64,
    paddingHorizontal: 28,
    gap: 12,
  },
  glassButton: {
    height: 52,
    borderRadius: 26,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  glassText: {
    color: WHITE,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    letterSpacing: 1.4,
  },
  or: {
    alignSelf: "center",
    marginTop: 40,
    color: "rgba(255,255,255,0.75)",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
  },

  bottom: {
    paddingHorizontal: 28,
    alignItems: "center",
    gap: 20,
  },
  primaryButton: {
    alignSelf: "stretch",
    height: 54,
    borderRadius: 27,
    backgroundColor: WHITE,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    color: NAVY,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 13,
    letterSpacing: 1.4,
  },
  footerText: {
    color: WHITE,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
  },
  footerLink: {
    color: ORANGE,
    fontFamily: "PlusJakartaSans-SemiBold",
    textDecorationLine: "underline",
  },

  pressed: {
    opacity: 0.8,
  },
});