import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Text as SvgText } from "react-native-svg";
import { getPostLoginDestination } from "../lib/post-login-route";
import { useAuthStore, waitForAuthHydration } from "../store/auth-store";
import { useOnboardingStore } from "../store/onboarding-store";
import { useUserStore } from "../store/user-store";
import { useRole } from "./context/rolecontext";

/* ----------------------------- Design tokens ----------------------------- */
const BG = "#ED6C0E";
const NAVY = "#002653";
const WHITE = "#FFFFFF";

const ICON_SIZE = 150;
const ICON_RADIUS = 38;

const WORD = "RIDIFY";
const FONT_SIZE = 50;
const STROKE = 8; // total stroke width -> ~4px white border showing outside the navy letters

// Approximate glyph widths (in em) for PlusJakartaSans-Bold, used to size each letter box
const GLYPH_EM: Record<string, number> = {
  R: 0.69,
  I: 0.3,
  D: 0.76,
  F: 0.6,
  Y: 0.68,
};

// Minimum time the splash stays visible so the full animation can play
const MIN_SPLASH_MS = 6000;
const FADE_OUT_MS = 300;

// TESTING ONLY: when true, every launch logs out and shows onboarding again.
// Set to false (or delete the block in initialise) before releasing the app.
const RESET_FOR_TESTING = false;

/* ------------------------------ Pulse rings ------------------------------ */
function Ring({ delay }: { delay: number }) {
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(
      withDelay(
        delay,
        withRepeat(
          withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }),
          -1,
          false,
        ),
      ),
    );
  }, [delay, p]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 1], [0.35, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(p.get(), [0, 1], [0.9, 2.4]) }],
  }));

  return <Animated.View pointerEvents="none" style={[styles.ring, style]} />;
}

/* ------------------------- One letter of the wordmark -------------------- */
function Letter({ char, index }: { char: string; index: number }) {
  const p = useSharedValue(0);
  const boxW = Math.ceil((GLYPH_EM[char] ?? 0.7) * FONT_SIZE + STROKE + 6);
  const boxH = Math.ceil(FONT_SIZE * 1.35);

  useEffect(() => {
    p.set(
      withDelay(
        750 + index * 90,
        withSpring(1, { damping: 11, stiffness: 150, mass: 0.7 }),
      ),
    );
  }, [index, p]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 0.5], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: (1 - p.get()) * 30 },
      { scale: 0.5 + 0.5 * p.get() },
    ],
  }));

  const common = {
    x: boxW / 2,
    y: FONT_SIZE * 1.02,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: FONT_SIZE,
    textAnchor: "middle" as const,
  };

  return (
    <Animated.View style={style}>
      <Svg width={boxW} height={boxH} style={styles.svgVisible}>
        {/* White border: a thick white stroke drawn underneath */}
        <SvgText
          {...common}
          fill={WHITE}
          stroke={WHITE}
          strokeWidth={STROKE}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {char}
        </SvgText>
        {/* Navy letter drawn on top */}
        <SvgText {...common} fill={NAVY}>
          {char}
        </SvgText>
      </Svg>
    </Animated.View>
  );
}

/* ------------------------------ Loading dots ----------------------------- */
function Dot({ delay }: { delay: number }) {
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 450, easing: Easing.inOut(Easing.quad) }),
            withTiming(0, { duration: 450, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [delay, p]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 1], [0.3, 1]),
    transform: [{ scale: interpolate(p.get(), [0, 1], [0.8, 1.25]) }],
  }));

  return <Animated.View style={[styles.dot, style]} />;
}

/* --------------------------------- Screen -------------------------------- */
export default function SplashScreen() {
  const { setRole } = useRole();

  // Shared animation values
  const screenOpacity = useSharedValue(1);
  const iconIn = useSharedValue(0);
  const float = useSharedValue(0);
  const shine = useSharedValue(0);
  const tagLeft = useSharedValue(0);
  const tagRight = useSharedValue(0);
  const dotsIn = useSharedValue(0);

  /* ---- Start the animations ---- */
  useEffect(() => {
    // Icon pops in with a springy overshoot
    iconIn.set(
      withDelay(150, withSpring(1, { damping: 10, stiffness: 110, mass: 0.9 })),
    );

    // Gentle floating after it lands
    float.set(
      withDelay(
        1000,
        withRepeat(
          withSequence(
            withTiming(-7, {
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
            }),
            withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          false,
        ),
      ),
    );

    // Light sweep across the icon, repeated
    shine.set(
      withDelay(
        900,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
            withDelay(1400, withTiming(0, { duration: 0 })),
          ),
          -1,
          false,
        ),
      ),
    );

    // Tagline: first half slides in from the left, second from the right
    tagLeft.set(
      withDelay(
        1500,
        withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }),
      ),
    );
    tagRight.set(
      withDelay(
        1650,
        withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }),
      ),
    );

    dotsIn.set(withDelay(1900, withTiming(1, { duration: 500 })));
  }, [iconIn, float, shine, tagLeft, tagRight, dotsIn]);

  /* ---- Navigation logic (unchanged behaviour, plus a soft fade-out) ---- */
  useEffect(() => {
    const leave = async (href: Parameters<typeof router.replace>[0]) => {
      screenOpacity.set(withTiming(0, { duration: FADE_OUT_MS }));
      await new Promise((resolve) => setTimeout(resolve, FADE_OUT_MS));
      router.replace(href);
    };

    const initialise = async () => {
      // Keep the splash up long enough for the animation, and wait for the saved login to load
      await Promise.all([
        new Promise((resolve) => setTimeout(resolve, MIN_SPLASH_MS)),
        waitForAuthHydration(),
      ]);

      if (RESET_FOR_TESTING) {
        await AsyncStorage.removeItem("hasSeenOnboarding");
        useAuthStore.getState().logout();
      }

      const token = useAuthStore.getState().token;
      if (token) {
        // If no choices are cached yet, load them from the on-device account before deciding.
        const profile = useUserStore.getState().profile;
        if (
          !useOnboardingStore.getState().searchingFor &&
          !profile?.searchingFor
        ) {
          await Promise.race([
            useUserStore
              .getState()
              .fetchProfile()
              .catch(() => {}),
            new Promise((resolve) => setTimeout(resolve, 4000)),
          ]);
        } else {
          useUserStore
            .getState()
            .fetchProfile()
            .catch(() => {});
        }

        // Send the user where their onboarding choices say they belong
        const { href, role } = await getPostLoginDestination();
        setRole(role);
        await leave(href);
        return;
      }

      const hasSeenOnboarding = await AsyncStorage.getItem("hasSeenOnboarding");
      await leave(hasSeenOnboarding ? "/login" : "/onboarding/screen1");
    };

    initialise();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---- Animated styles ---- */
  const screenStyle = useAnimatedStyle(() => ({
    opacity: screenOpacity.get(),
  }));

  const iconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(iconIn.get(), [0, 0.4], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: float.get() },
      { scale: 0.2 + 0.8 * iconIn.get() },
      { rotate: `${(1 - iconIn.get()) * -14}deg` },
    ],
  }));

  const shineStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: interpolate(
          shine.get(),
          [0, 1],
          [-ICON_SIZE * 0.8, ICON_SIZE * 1.4],
        ),
      },
      { skewX: "-20deg" },
    ],
  }));

  const tagLeftStyle = useAnimatedStyle(() => ({
    opacity: tagLeft.get(),
    transform: [{ translateX: (1 - tagLeft.get()) * -40 }],
  }));

  const tagRightStyle = useAnimatedStyle(() => ({
    opacity: tagRight.get(),
    transform: [{ translateX: (1 - tagRight.get()) * 40 }],
  }));

  const dotsStyle = useAnimatedStyle(() => ({ opacity: dotsIn.get() }));

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={BG} translucent={false} />

      <Animated.View style={[styles.content, screenStyle]}>
        {/* Icon with pulse rings behind it */}
        <View style={styles.iconWrap}>
          <Ring delay={900} />
          <Ring delay={1700} />

          <Animated.View style={[styles.iconShadow, iconStyle]}>
            <View style={styles.iconClip}>
              <Image
                source={require("../assets/images/icon.png")}
                style={styles.icon}
                resizeMode="cover"
              />
              {/* Shine sweep */}
              <Animated.View
                pointerEvents="none"
                style={[styles.shine, shineStyle]}
              >
                <LinearGradient
                  colors={[
                    "rgba(255,255,255,0)",
                    "rgba(255,255,255,0.65)",
                    "rgba(255,255,255,0)",
                  ]}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </View>
          </Animated.View>
        </View>

        {/* RIDIFY wordmark: navy letters with a white border */}
        <View style={styles.wordRow}>
          {WORD.split("").map((char, i) => (
            <Letter key={`${char}-${i}`} char={char} index={i} />
          ))}
        </View>

        {/* Tagline */}
        <View style={styles.tagRow}>
          <Animated.Text style={[styles.tagline, tagLeftStyle]}>
            FIND A HOME.
          </Animated.Text>
          <Animated.Text style={[styles.tagline, tagRightStyle]}>
            {" "}
            FIND OPPORTUNITY
          </Animated.Text>
        </View>
      </Animated.View>

      {/* Loading dots */}
      <Animated.View style={[styles.dots, dotsStyle]}>
        <Dot delay={0} />
        <Dot delay={150} />
        <Dot delay={300} />
      </Animated.View>
    </View>
  );
}

/* --------------------------------- Styles -------------------------------- */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 26,
  },
  ring: {
    position: "absolute",
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    borderWidth: 2,
    borderColor: WHITE,
  },
  iconShadow: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    backgroundColor: WHITE,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  iconClip: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: ICON_RADIUS,
    overflow: "hidden",
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  shine: {
    position: "absolute",
    top: 0,
    bottom: 0,
    width: ICON_SIZE * 0.45,
  },
  svgVisible: {
    overflow: "visible",
  },
  wordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    marginTop: 8,
    paddingHorizontal: 20,
  },
  tagline: {
    color: WHITE,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    letterSpacing: 1.6,
  },
  dots: {
    position: "absolute",
    bottom: 64,
    flexDirection: "row",
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: WHITE,
  },
});
