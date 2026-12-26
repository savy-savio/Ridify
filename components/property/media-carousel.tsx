import { useTheme } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useVideoPlayer, VideoView } from "expo-video";
import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from "react-native";
import {
  FlatList,
  Modal,
  Pressable,
  StatusBar as RNStatusBar,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH } from "../auth/auth-ui";

/** Photos first, then the videos, all in one swipeable list */
interface Slide {
  type: "image" | "video";
  uri: string;
}

interface Props {
  images: string[];
  videos: string[];
  height: number;
  /** When true, tapping a photo or video (or the expand button) opens it full screen */
  fullscreen?: boolean;
  /** Distance of the expand button from the right edge. Raise it when other buttons sit there. Default: 20 */
  expandRight?: number;
  /** Distance of the expand button from the top. Default: just under the status bar (for full-bleed headers) */
  expandTop?: number;
  /** Width of the carousel. Default: the screen width. Pass it when the carousel sits inside padding. */
  width?: number;
  /** The soft fade into the page colour along the bottom. Turn it off when the photo sits in a card. Default: true */
  fade?: boolean;
}

/** Keeps only real links ("https://...", "file://..."). An empty text would crash the video player. */
const usable = (list?: (string | null | undefined)[]) =>
  (Array.isArray(list) ? list : [])
    .map((u) => (typeof u === "string" ? u.trim() : ""))
    .filter((u) => /^[a-z][a-z0-9+.-]*:\/\//i.test(u));

const buildSlides = (images: string[], videos: string[]): Slide[] => {
  const list: Slide[] = [];
  usable(images).forEach((uri) => list.push({ type: "image", uri }));
  usable(videos).forEach((uri) => list.push({ type: "video", uri }));
  return list;
};

/* ------------------------------------------------------------------ */
/* One photo                                                           */
/* ------------------------------------------------------------------ */
interface ImageSlideProps {
  uri: string;
  width: number;
  height: number;
  background: string;
  onPress?: () => void;
}

function ImageSlideBase({
  uri,
  width,
  height,
  background,
  onPress,
}: ImageSlideProps) {
  const image = (
    <Image
      source={{ uri }}
      style={{ width, height, backgroundColor: background }}
      contentFit="cover"
      transition={150}
      cachePolicy="memory-disk"
    />
  );
  if (!onPress) return image;
  return <Pressable onPress={onPress}>{image}</Pressable>;
}
const ImageSlide = memo(ImageSlideBase);

/* ------------------------------------------------------------------ */
/* One video: plays by itself (muted) while it is the slide shown      */
/* ------------------------------------------------------------------ */
interface VideoSlideProps {
  uri: string;
  width: number;
  height: number;
  active: boolean;
  /** Optional: tapping the video calls this (used to open full screen) */
  onPress?: () => void;
}

function VideoSlideBase({
  uri,
  width,
  height,
  active,
  onPress,
}: VideoSlideProps) {
  const [muted, setMuted] = useState(true);

  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
  });

  // play when this slide is on screen, pause when it is swiped away
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return (
    <View style={{ width, height, backgroundColor: "#000000" }}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
      {!!onPress && (
        <Pressable style={StyleSheet.absoluteFill} onPress={onPress} />
      )}
      <Pressable
        style={styles.muteButton}
        hitSlop={10}
        onPress={() => setMuted((m) => !m)}
      >
        <Feather
          name={muted ? "volume-x" : "volume-2"}
          size={16}
          color="#FFFFFF"
        />
      </Pressable>
    </View>
  );
}
/** One video that plays by itself (muted) while `active` is true. Also used by the admin screen. */
export const VideoSlide = memo(VideoSlideBase);

/* ------------------------------------------------------------------ */
/* Full screen: one photo (pinch to zoom on iPhone)                    */
/* ------------------------------------------------------------------ */
function FullscreenImage({
  uri,
  width,
  height,
}: {
  uri: string;
  width: number;
  height: number;
}) {
  return (
    <ScrollView
      style={{ width, height }}
      contentContainerStyle={{
        width,
        height,
        alignItems: "center",
        justifyContent: "center",
      }}
      maximumZoomScale={4}
      minimumZoomScale={1}
      bouncesZoom
      centerContent
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
    >
      <Image
        source={{ uri }}
        style={{ width, height }}
        contentFit="contain"
        transition={150}
        cachePolicy="memory-disk"
      />
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Full screen: one video with the normal player controls              */
/* ------------------------------------------------------------------ */
function FullscreenVideo({
  uri,
  width,
  height,
  active,
}: {
  uri: string;
  width: number;
  height: number;
  active: boolean;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });

  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);

  return (
    <View style={{ width, height, backgroundColor: "#000000" }}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls
        allowsFullscreen={false}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Full screen viewer: swipe between every photo and video             */
/* ------------------------------------------------------------------ */
interface ViewerProps {
  visible: boolean;
  slides: Slide[];
  startIndex: number;
  onClose: (lastIndex: number) => void;
}

function FullscreenViewer({
  visible,
  slides,
  startIndex,
  onClose,
}: ViewerProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);

  // every time the viewer opens, start on the slide that was tapped
  useEffect(() => {
    if (visible) setIndex(startIndex);
  }, [visible, startIndex]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const renderItem: ListRenderItem<Slide> = ({ item, index: i }) => {
    if (item.type === "image") {
      return <FullscreenImage uri={item.uri} width={width} height={height} />;
    }
    // only the video on screen (and its neighbours) gets a real player
    if (Math.abs(i - index) > 1) {
      return <View style={{ width, height, backgroundColor: "#000000" }} />;
    }
    return (
      <FullscreenVideo
        uri={item.uri}
        width={width}
        height={height}
        active={i === index}
      />
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      supportedOrientations={["portrait", "landscape"]}
      onRequestClose={() => onClose(index)}
    >
      <View style={styles.viewer}>
        <RNStatusBar barStyle="light-content" backgroundColor="#000000" />
        <FlatList<Slide>
          // a new key when the screen turns, so every page is measured again
          key={`viewer-${width}`}
          data={slides}
          keyExtractor={(s, i) => `${s.type}-${i}-${s.uri}`}
          renderItem={renderItem}
          extraData={index}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          removeClippedSubviews={false}
          initialScrollIndex={Math.min(
            startIndex,
            Math.max(slides.length - 1, 0),
          )}
          initialNumToRender={3}
          windowSize={5}
          getItemLayout={(_d, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          onMomentumScrollEnd={onScrollEnd}
        />

        {/* Close button */}
        <Pressable
          style={[styles.closeButton, { top: insets.top + 10 }]}
          hitSlop={12}
          onPress={() => onClose(index)}
          accessibilityRole="button"
          accessibilityLabel="Close full screen"
        >
          <Feather name="x" size={22} color="#FFFFFF" />
        </Pressable>

        {/* 2 / 6 */}
        {slides.length > 1 && (
          <View
            style={[styles.counter, { top: insets.top + 14 }]}
            pointerEvents="none"
          >
            <Text style={styles.counterText}>
              {index + 1} / {slides.length}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* The carousel                                                        */
/* ------------------------------------------------------------------ */
export function PropertyMediaCarousel({
  images,
  videos,
  height,
  fullscreen = false,
  expandRight = 20,
  expandTop,
  width: widthProp,
  fade = true,
}: Props): React.JSX.Element {
  const { theme: t } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const width = widthProp ?? screenWidth;
  const insets = useSafeAreaInsets();
  const focused = useIsFocused(); // pause the video when another screen is on top
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const listRef = useRef<FlatList<Slide>>(null);

  // the lists are rebuilt on every render of the screen, so compare by content
  const imagesKey = (images ?? []).join("|");
  const videosKey = (videos ?? []).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const slides = useMemo(
    () => buildSlides(images, videos),
    [imagesKey, videosKey],
  );

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const openViewer = useCallback(() => setViewerOpen(true), []);

  // closing the viewer: jump the small carousel to the slide that was last seen
  const closeViewer = useCallback((lastIndex: number) => {
    setViewerOpen(false);
    setIndex(lastIndex);
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index: lastIndex, animated: false });
    });
  }, []);

  const renderItem: ListRenderItem<Slide> = useCallback(
    ({ item, index: i }) => {
      if (item.type === "image") {
        return (
          <ImageSlide
            uri={item.uri}
            width={width}
            height={height}
            background={t.bgBottom}
            onPress={fullscreen ? openViewer : undefined}
          />
        );
      }
      // only the video on screen (and its neighbours) gets a real player
      if (Math.abs(i - index) > 1) {
        return <View style={{ width, height, backgroundColor: "#000000" }} />;
      }
      return (
        <VideoSlide
          uri={item.uri}
          width={width}
          height={height}
          // the small video rests while the full screen one plays
          active={focused && !viewerOpen && i === index}
          onPress={fullscreen ? openViewer : undefined}
        />
      );
    },
    [
      width,
      height,
      index,
      focused,
      viewerOpen,
      fullscreen,
      openViewer,
      t.bgBottom,
    ],
  );

  return (
    <View style={{ height }}>
      {slides.length > 0 ? (
        <FlatList<Slide>
          ref={listRef}
          data={slides}
          keyExtractor={(s, i) => `${s.type}-${i}-${s.uri}`}
          renderItem={renderItem}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          // keep every slide mounted: removing off-screen views is what made photos disappear
          removeClippedSubviews={false}
          initialNumToRender={3}
          windowSize={5}
          getItemLayout={(_data, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          onMomentumScrollEnd={onScrollEnd}
          extraData={renderItem}
        />
      ) : (
        <View
          style={{
            width,
            height,
            backgroundColor: t.bgBottom,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="home" size={44} color={t.w(0.3)} />
        </View>
      )}

      {fade && (
        <LinearGradient
          colors={[t.bgA(0), t.bgA(0.85), t.bg]}
          locations={[0, 0.7, 1]}
          style={styles.fade}
          pointerEvents="none"
        />
      )}

      {slides.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {slides.map((s, i) => (
            <View
              key={`${s.type}-${i}`}
              style={[
                styles.dot,
                { backgroundColor: fade ? t.w(0.4) : "rgba(255,255,255,0.6)" },
                i === index && styles.dotActive,
              ]}
            />
          ))}
        </View>
      )}

      {/* Expand button (top right, level with the back button) */}
      {fullscreen && slides.length > 0 && (
        <Pressable
          style={[
            styles.expandButton,
            { top: expandTop ?? insets.top + 8, right: expandRight },
          ]}
          hitSlop={10}
          onPress={openViewer}
          accessibilityRole="button"
          accessibilityLabel="View full screen"
        >
          <Feather name="maximize-2" size={18} color="#FFFFFF" />
        </Pressable>
      )}

      {fullscreen && (
        <FullscreenViewer
          visible={viewerOpen}
          slides={slides}
          startIndex={index}
          onClose={closeViewer}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 140 },
  dots: {
    position: "absolute",
    bottom: 14,
    alignSelf: "center",
    flexDirection: "row",
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 22, backgroundColor: AUTH.orange },
  muteButton: {
    position: "absolute",
    right: 16,
    bottom: 36,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(17,23,38,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  expandButton: {
    position: "absolute",
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(17,23,38,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  /* Full screen viewer */
  viewer: { flex: 1, backgroundColor: "#000000" },
  closeButton: {
    position: "absolute",
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  counter: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  counterText: {
    fontSize: 12.5,
    fontFamily: "PlusJakartaSans-SemiBold",
    color: "#FFFFFF",
  },
});
