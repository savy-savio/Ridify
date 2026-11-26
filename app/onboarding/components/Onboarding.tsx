import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GridReveal, { GRID_REVEAL_MS } from "./GridReveal";

/* ----------------------------- Your colors ------------------------------ */
const NAVY = "#1C2435";
const ORANGE = "#FF8500";
const WHITE = "#FFFFFF";
const BODY_TEXT = "#5B6270";
const DOT_INACTIVE = "#FFE1BF"; // light tint of your orange

const SHEET_RADIUS = 36;
const SHEET_OVERLAP = 46; // how far the white sheet climbs over the photo
// The sheet and text wait until the photo grid has mostly taken shape
const SHEET_DELAY = Math.round(GRID_REVEAL_MS * 0.6);
const SHEET_EXTRA = 42; // extra height for the white sheet: raise for a taller sheet, lower for a shorter one

interface Props {
  image: any;
  // Optional: choose which part of the photo stays visible when it is cropped
  focus?: { left?: string; top?: string };
  title: string;
  description: string;
  currentPage: number;
  totalPages: number;
  onNext: () => void;
}

const Onboarding = ({
  image,
  focus,
  title,
  description,
  currentPage,
  totalPages,
  onNext,
}: Props) => {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const isLast = currentPage === totalPages;

  // The sheet is only as tall as its content; the photo fills all the space above it
  const [sheetH, setSheetH] = useState(330);
  const heroHeight = Math.max(height - sheetH + SHEET_OVERLAP, height * 0.4);

  // Slow "zoom out" on the photo when the screen opens
  const zoom = useSharedValue(1.12);
  useEffect(() => {
    zoom.set(
      withTiming(1, { duration: 2000, easing: Easing.out(Easing.cubic) }),
    );
  }, [zoom]);
  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ scale: zoom.get() }],
  }));

  const handleSkip = async () => {
    await AsyncStorage.setItem("hasSeenOnboarding", "true");
    router.replace("/role/selection");
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor={NAVY} translucent={false} />

      {/* Photo */}
      <View style={[styles.hero, { height: heroHeight }]}>
        <Animated.View style={[StyleSheet.absoluteFill, zoomStyle]}>
          <ExpoImage
            source={image}
            style={styles.heroImage}
            contentFit="cover"
            contentPosition={focus ?? { left: "50%", top: "50%" }}
          />
        </Animated.View>
        {/* Soft dark fade at the top so the status bar / Skip stay readable */}
        <LinearGradient
          colors={["rgba(0,0,0,0.4)", "rgba(0,0,0,0)"]}
          style={styles.topFade}
        />
        {/* Grid of tiles that opens up and reveals the photo */}
        <GridReveal />
      </View>

      {/* Skip (hidden on the last screen) */}
      {!isLast && (
        <Animated.View
          entering={FadeIn.delay(SHEET_DELAY + 500).duration(400)}
          style={[styles.skipWrap, { top: insets.top + 14 }]}
        >
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.skipButton}
            onPress={handleSkip}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* White bottom sheet */}
      <Animated.View
        entering={SlideInDown.delay(SHEET_DELAY)
          .duration(650)
          .easing(Easing.out(Easing.cubic))}
        onLayout={(e) => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (Math.abs(h - sheetH) > 1) setSheetH(h);
        }}
        style={styles.sheet}
      >
        <View style={styles.sheetTop}>
          <Animated.View entering={FadeInDown.delay(SHEET_DELAY + 350).duration(500)}>
            <Image
              source={require("../../../assets/images/logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </Animated.View>

          <Animated.Text
            entering={FadeInDown.delay(SHEET_DELAY + 450).duration(500)}
            style={styles.title}
          >
            {title}
          </Animated.Text>

          <Animated.Text
            entering={FadeInDown.delay(SHEET_DELAY + 550).duration(500)}
            style={styles.description}
          >
            {description}
          </Animated.Text>
        </View>

        {/* Footer: dots on the left, button on the right */}
        <Animated.View
          entering={FadeInDown.delay(SHEET_DELAY + 650).duration(500)}
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 16) + 22 },
          ]}
        >
          <View style={styles.pagination}>
            {Array.from({ length: totalPages }).map((_, index) => (
              <View
                key={index}
                style={[
                  styles.dot,
                  currentPage === index + 1 && styles.activeDot,
                ]}
              />
            ))}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.nextButton}
            onPress={() => onNext()}
          >
            <Text style={styles.nextText}>
              {isLast ? "Get Started" : "Next"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={WHITE} />
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

export default Onboarding;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: WHITE,
  },

  hero: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    overflow: "hidden",
    backgroundColor: NAVY,
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  topFade: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },

  skipWrap: {
    position: "absolute",
    right: 20,
    zIndex: 5,
  },
  skipButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  skipText: {
    color: WHITE,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 14,
  },

  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: WHITE,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  sheetTop: {
    alignItems: "center",
    paddingTop: 28 + SHEET_EXTRA,
    paddingHorizontal: 28,
  },
  logo: {
    width: 64,
    height: 64,
  },
  title: {
    marginTop: 14,
    color: ORANGE,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 24,
    lineHeight: 32,
    textAlign: "center",
  },
  description: {
    marginTop: 10,
    color: BODY_TEXT,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 28,
    paddingTop: 16,
  },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: DOT_INACTIVE,
  },
  activeDot: {
    width: 28,
    backgroundColor: ORANGE,
  },
  nextButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 30,
    backgroundColor: ORANGE,
  },
  nextText: {
    color: WHITE,
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 16,
  },
});