import { Feather } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, Ellipse, Mask, Rect } from "react-native-svg";
import { ORANGE } from "./kyc-ui";

const DARK = "#0B1424";

/** Front-camera selfie screen (oval guide, retake, confirm). Used by the artisan and landlord KYC. */
export default function SelfieCapture({
  onConfirm,
}: {
  onConfirm: (uri: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);

  // Ask for the camera as soon as the screen opens
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permission?.granted]);

  const close = () => router.back();

  const capture = async () => {
    if (!cameraRef.current || !ready || busy) return;
    setBusy(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (pic?.uri) setPhoto(pic.uri);
    } catch {
      Alert.alert("Could not take the photo", "Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmPhoto = () => {
    if (!photo) return;
    onConfirm(photo);
    router.back();
  };

  /* ---- waiting for the permission answer ---- */
  if (!permission) {
    return (
      <View style={[styles.fill, styles.center]}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  /* ---- camera not allowed ---- */
  if (!permission.granted) {
    return (
      <View style={[styles.fill, styles.center, { paddingHorizontal: 32 }]}>
        <View style={styles.permIcon}>
          <Feather name="camera-off" size={30} color="#FFFFFF" />
        </View>
        <Text style={styles.permTitle}>Camera access needed</Text>
        <Text style={styles.permText}>
          We use your front camera to take a live selfie and match it with your
          ID. The photo is only used for verification.
        </Text>
        <Pressable
          style={styles.primaryBtn}
          onPress={() =>
            permission.canAskAgain ? requestPermission() : Linking.openSettings()
          }
        >
          <Text style={styles.primaryText}>
            {permission.canAskAgain ? "Allow camera" : "Open settings"}
          </Text>
        </Pressable>
        <Pressable onPress={close} style={{ marginTop: 18 }}>
          <Text style={styles.linkText}>Not now</Text>
        </Pressable>
      </View>
    );
  }

  /* ---- oval guide ---- */
  const ovalW = Math.min(width * 0.72, 320);
  const ovalH = ovalW * 1.3;
  const cx = width / 2;
  const cy = height * 0.4;

  /* ---- review the photo just taken ---- */
  if (photo) {
    const size = Math.min(width * 0.78, 340);
    return (
      <View style={[styles.fill, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <View style={styles.topSpacer} />
          <Text style={styles.topTitle}>Check your selfie</Text>
          <View style={styles.topSpacer} />
        </View>

        <View style={styles.previewWrap}>
          <View style={[styles.previewRing, { width: size + 12, height: size + 12, borderRadius: (size + 12) / 2 }]}>
            <Image
              source={{ uri: photo }}
              style={{ width: size, height: size, borderRadius: size / 2 }}
              contentFit="cover"
            />
          </View>
          <Text style={styles.previewHint}>
            Is your face clear and well lit? If not, retake it.
          </Text>
        </View>

        <View style={[styles.bottomRow, { paddingBottom: insets.bottom + 24 }]}>
          <Pressable style={styles.ghostBtn} onPress={() => setPhoto(null)}>
            <Feather name="refresh-cw" size={16} color="#FFFFFF" />
            <Text style={styles.ghostText}>Retake</Text>
          </Pressable>
          <Pressable style={[styles.primaryBtn, { flex: 1.5 }]} onPress={confirmPhoto}>
            <Text style={styles.primaryText}>Use this photo</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  /* ---- live camera ---- */
  return (
    <View style={styles.fill}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="front"
        onCameraReady={() => setReady(true)}
      />

      {/* dark overlay with an oval cut-out */}
      <Svg
        width={width}
        height={height}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <Mask id="hole">
            <Rect width={width} height={height} fill="white" />
            <Ellipse cx={cx} cy={cy} rx={ovalW / 2} ry={ovalH / 2} fill="black" />
          </Mask>
        </Defs>
        <Rect
          width={width}
          height={height}
          fill="rgba(8,14,26,0.66)"
          mask="url(#hole)"
        />
        <Ellipse
          cx={cx}
          cy={cy}
          rx={ovalW / 2}
          ry={ovalH / 2}
          fill="none"
          stroke={ready ? ORANGE : "#FFFFFF"}
          strokeWidth={3}
          strokeDasharray="12 9"
        />
      </Svg>

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.closeBtn} onPress={close} hitSlop={8}>
          <Feather name="x" size={22} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.topTitle}>Take a live selfie</Text>
        <View style={styles.topSpacer} />
      </View>

      <View style={[styles.captureArea, { paddingBottom: insets.bottom + 28 }]}>
        <Text style={styles.guideText}>
          Fit your face inside the oval and look straight at the camera
        </Text>
        <View style={styles.tipsRow}>
          <View style={styles.tip}>
            <Feather name="sun" size={13} color="#FFFFFF" />
            <Text style={styles.tipText}>Good lighting</Text>
          </View>
          <View style={styles.tip}>
            <Feather name="eye" size={13} color="#FFFFFF" />
            <Text style={styles.tipText}>No sunglasses or cap</Text>
          </View>
        </View>

        <Pressable
          onPress={capture}
          disabled={!ready || busy}
          style={[styles.shutterOuter, (!ready || busy) && { opacity: 0.5 }]}
          accessibilityLabel="Take photo"
        >
          {busy ? (
            <ActivityIndicator color={DARK} />
          ) : (
            <View style={styles.shutterInner} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: DARK },
  center: { alignItems: "center", justifyContent: "center" },

  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  topSpacer: { width: 42 },
  topTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 16,
    color: "#FFFFFF",
  },

  captureArea: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    paddingHorizontal: 28,
  },
  guideText: {
    textAlign: "center",
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 14,
    lineHeight: 21,
    color: "#FFFFFF",
  },
  tipsRow: { flexDirection: "row", gap: 10, marginTop: 14, marginBottom: 26 },
  tip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tipText: {
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 11,
    color: "#FFFFFF",
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#FFFFFF",
  },

  previewWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  previewRing: {
    borderWidth: 3,
    borderColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  previewHint: {
    marginTop: 26,
    paddingHorizontal: 40,
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    lineHeight: 21,
    color: "rgba(255,255,255,0.8)",
  },
  bottomRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
  },
  ghostBtn: {
    flex: 1,
    height: 56,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  ghostText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  primaryBtn: {
    height: 56,
    paddingHorizontal: 28,
    borderRadius: 18,
    backgroundColor: ORANGE,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: "#FFFFFF",
  },
  linkText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 14,
    color: "rgba(255,255,255,0.75)",
  },
  permIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 22,
  },
  permTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 20,
    color: "#FFFFFF",
    marginBottom: 10,
  },
  permText: {
    textAlign: "center",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 14,
    lineHeight: 22,
    color: "rgba(255,255,255,0.75)",
    marginBottom: 28,
  },
});