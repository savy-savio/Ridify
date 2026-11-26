import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

/* ------------------------------ Settings -------------------------------- */
const COLS = 6; // tiles across (more = finer grid)
const GAP = 2; // thickness of the grid lines
const TILE_COLOR = "#222B3F"; // a touch lighter than the navy background
const LINE_COLOR = "#1C2435"; // same navy as the hero background

const WAVE_MS = 850; // how long the reveal takes to travel across the grid
const TILE_MS = 440; // how long each single tile takes to open
const LINES_DELAY = WAVE_MS + 120; // when the grid lines start closing
const LINES_MS = 560; // how long the lines take to close
const JITTER_MS = 110; // small random-looking offset so it feels organic

/** Total time the effect needs (use this to delay the rest of the screen) */
export const GRID_REVEAL_MS = LINES_DELAY + LINES_MS;

/* -------------------------------- Tile ---------------------------------- */
interface TileProps {
  left: number;
  top: number;
  size: number;
  delay: number;
}

const Tile = ({ left, top, size, delay }: TileProps) => {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withTiming(1, { duration: TILE_MS, easing: Easing.out(Easing.cubic) }),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The cover shrinks and fades, so the photo opens up from the middle of each cell
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.get(),
    transform: [{ scale: 1 - 0.55 * progress.get() }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left,
          top,
          width: size,
          height: size,
          backgroundColor: TILE_COLOR,
        },
        style,
      ]}
    />
  );
};

/* ------------------------------ GridReveal ------------------------------- */
/**
 * Put this INSIDE the photo container (the one with overflow: "hidden").
 * It covers the photo with a grid of tiles that open in a wave from the
 * centre, then the grid lines close and the photo becomes one clean image.
 */
const GridReveal = () => {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [done, setDone] = useState(reduceMotion);

  const cell = width / COLS;
  // Enough rows to cover the tallest the photo can be; extra rows are clipped
  const rows = Math.ceil((height * 0.75) / cell);

  const tiles = useMemo(() => {
    const cx = COLS / 2;
    const cy = rows * 0.42; // wave starts a little above the middle
    const maxDist = Math.hypot(cx, Math.max(cy, rows - cy));
    const list: TileProps[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLS; c++) {
        const dist = Math.hypot(c + 0.5 - cx, r + 0.5 - cy) / maxDist;
        const jitter = (((r * 7 + c * 13) % 5) / 5) * JITTER_MS;
        list.push({
          left: c * cell,
          top: r * cell,
          size: cell + 0.5, // tiny overlap, no hairline seams
          delay: dist * WAVE_MS + jitter,
        });
      }
    }
    return list;
  }, [rows, cell]);

  // Grid lines: close up (thin out + fade) once the tiles have opened
  const lines = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    lines.set(
      withDelay(
        LINES_DELAY,
        withTiming(1, { duration: LINES_MS, easing: Easing.inOut(Easing.cubic) }),
      ),
    );
    const timer = setTimeout(() => setDone(true), GRID_REVEAL_MS + 80);
    return () => clearTimeout(timer);
  }, [lines, reduceMotion]);

  const verticalStyle = useAnimatedStyle(() => ({
    opacity: 1 - lines.get(),
    transform: [{ scaleX: 1 - lines.get() }],
  }));
  const horizontalStyle = useAnimatedStyle(() => ({
    opacity: 1 - lines.get(),
    transform: [{ scaleY: 1 - lines.get() }],
  }));

  // Remove the whole layer when finished so it costs nothing afterwards
  if (done) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {tiles.map((t, i) => (
        <Tile key={i} {...t} />
      ))}

      {Array.from({ length: COLS - 1 }).map((_, i) => (
        <Animated.View
          key={`v${i}`}
          style={[
            {
              position: "absolute",
              left: (i + 1) * cell - GAP / 2,
              top: 0,
              width: GAP,
              height: rows * cell,
              backgroundColor: LINE_COLOR,
            },
            verticalStyle,
          ]}
        />
      ))}
      {Array.from({ length: rows - 1 }).map((_, i) => (
        <Animated.View
          key={`h${i}`}
          style={[
            {
              position: "absolute",
              top: (i + 1) * cell - GAP / 2,
              left: 0,
              height: GAP,
              width: width,
              backgroundColor: LINE_COLOR,
            },
            horizontalStyle,
          ]}
        />
      ))}
    </View>
  );
};

export default GridReveal;