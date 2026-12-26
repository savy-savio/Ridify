import { useTheme } from "@/hooks/use-app-theme";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
    Animated,
    DimensionValue,
    Easing,
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from "react-native";

/**
 * One shared animation drives every skeleton on screen, so all the shimmers
 * sweep in sync. It starts with the first skeleton and stops with the last.
 */
const progress = new Animated.Value(0);
let active = 0;
let loop: Animated.CompositeAnimation | null = null;

const retain = () => {
  active += 1;
  if (active === 1) {
    progress.setValue(0);
    loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
  }
};

const release = () => {
  active -= 1;
  if (active <= 0) {
    active = 0;
    loop?.stop();
    loop = null;
  }
};

type SkeletonProps = {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** A single shimmering placeholder block */
export const Skeleton = ({
  width = "100%",
  height = 14,
  radius = 8,
  style,
}: SkeletonProps) => {
  const { theme: t } = useTheme();
  const [w, setW] = useState(0);

  useEffect(() => {
    retain();
    return release;
  }, []);

  const base = t.isDark ? "rgba(255,255,255,0.08)" : "rgba(0,29,64,0.07)";
  const shine = t.isDark ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.85)";
  const clear = "rgba(255,255,255,0)";

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-w, w],
  });

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[
        { width, height, borderRadius: radius, backgroundColor: base },
        styles.clip,
        style,
      ]}
    >
      {w > 0 && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}
        >
          <LinearGradient
            colors={[clear, shine, clear]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
};

/** Wraps a whole skeleton so screen readers say "Loading" once, not per block */
export const SkeletonGroup = ({
  label = "Loading",
  style,
  children,
}: {
  label?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) => (
  <View
    accessible
    accessibilityRole="progressbar"
    accessibilityLabel={label}
    accessibilityState={{ busy: true }}
    style={style}
  >
    {children}
  </View>
);

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
});
