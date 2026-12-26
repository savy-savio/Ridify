import { Image } from "expo-image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

export type BannerAction =
  | { type: "category"; id: string }
  | { type: "route"; href: string };

interface Slide {
  id: string;
  label: string;
  image: ImageSourcePropType;
  action: BannerAction;
}

/** The adverts are the Canva designs (1200 x 780), so the text is already inside each image. */
const SLIDES: Slide[] = [
  {
    id: "all-in-one",
    label: "Everything you need, in one app",
    image: require("../../assets/ads/all-in-one.jpg"),
    action: { type: "category", id: "all" },
  },
  {
    id: "homes",
    label: "Find a home you'll love",
    image: require("../../assets/ads/homes.jpg"),
    action: { type: "route", href: "/all-homes" },
  },
  {
    id: "rentals",
    label: "Rent anything, pay for what you use",
    image: require("../../assets/ads/rentals.jpg"),
    action: { type: "category", id: "all" },
  },
  {
    id: "artisans",
    label: "Book a trusted artisan",
    image: require("../../assets/ads/artisans.jpg"),
    // the artisans list (the same page "See all" opens on the home screen)
    action: { type: "route", href: "/jobs/artisans" },
  },
  {
    id: "jobs",
    label: "Your next job is one tap away",
    image: require("../../assets/ads/jobs.jpg"),
    // the open jobs list, on its own page
    action: { type: "route", href: "/jobs/all" },
  },
];

const ORANGE = "#FF8500";
const AUTO_MS = 5000;

/** Shape of the Canva images: 1200 / 780 */
const RATIO = 1200 / 780;
/**
 * Banner height compared with the image's own shape (1 = exact shape).
 * Below 1 the banner is shorter and the image fills it, so a little is trimmed off
 * the top and bottom (the artwork has margins for this). 0.92 = 8% shorter.
 * Don't go below about 0.9 or the top and bottom labels start to get cut.
 */
const HEIGHT_RATIO = 0.92;

/**
 * Endless loop: the slides are repeated many times and the list starts in the
 * middle, so it always keeps moving forward and never jumps back to the first slide.
 */
const N = SLIDES.length;
const REPEAT = 200;
const LOOP: Slide[] = Array.from(
  { length: N * REPEAT },
  (_, i) => SLIDES[i % N],
);
const START = N * (REPEAT / 2);

export const AdBanner = ({
  width,
  onAction,
}: {
  /** width of the banner (screen width minus the side padding) */
  width: number;
  /** a = what the slide does by default, slideId = which slide was tapped */
  onAction: (a: BannerAction, slideId: string) => void;
}) => {
  const height = Math.round((width / RATIO) * HEIGHT_RATIO);
  const listRef = useRef<FlatList<Slide>>(null);
  const posRef = useRef(START); // position in the long repeated list
  const pausedRef = useRef(false);
  const [index, setIndex] = useState(0); // which slide (for the dots)

  // slide automatically, always forward, like an advert
  useEffect(() => {
    const timer = setInterval(() => {
      if (pausedRef.current) return;
      const next = posRef.current + 1;
      listRef.current?.scrollToOffset({ offset: next * width, animated: true });
      posRef.current = next;
      setIndex(next % N);
    }, AUTO_MS);
    return () => clearInterval(timer);
  }, [width]);

  const onEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      let pos = Math.round(e.nativeEvent.contentOffset.x / width);
      // far from the middle after a long time: quietly move back to the middle
      // (to the SAME slide, so nobody sees it)
      if (pos < N * 10 || pos > N * (REPEAT - 10)) {
        pos = START + (pos % N);
        listRef.current?.scrollToOffset({
          offset: pos * width,
          animated: false,
        });
      }
      posRef.current = pos;
      setIndex(pos % N);
      pausedRef.current = false;
    },
    [width],
  );

  const renderItem = ({ item }: { item: Slide }) => (
    <Pressable
      onPress={() => onAction(item.action, item.id)}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      style={({ pressed }) => [{ width, height }, pressed && { opacity: 0.96 }]}
    >
      <Image
        source={item.image}
        style={[styles.slide, { width, height }]}
        contentFit="cover"
        transition={200}
      />
    </Pressable>
  );

  return (
    <View style={{ width }}>
      <FlatList
        ref={listRef}
        data={LOOP}
        keyExtractor={(_, i) => String(i)}
        initialScrollIndex={START}
        initialNumToRender={3}
        windowSize={5}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        onScrollBeginDrag={() => (pausedRef.current = true)}
        onMomentumScrollEnd={onEnd}
        decelerationRate="fast"
        style={styles.list}
      />
      <View style={styles.dots}>
        {SLIDES.map((s, i) => (
          <View key={s.id} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  list: { borderRadius: 24 },
  slide: { borderRadius: 24, overflow: "hidden" },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(120,130,150,0.35)",
  },
  dotOn: { width: 20, backgroundColor: ORANGE },
});
