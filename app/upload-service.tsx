import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthBackground } from "../components/auth/auth-ui";
import {
  Chip,
  FieldLabel,
  KycFooter,
  ORANGE,
  SelectField,
  TextField,
} from "../components/artisan/kyc-ui";
import { useAppDialog } from "../components/ui/app-dialog";
import { getErrorMessage } from "../lib/api/client";
import {
  AVAILABILITY_OPTIONS,
  ENGAGEMENT_OPTIONS,
  MAX_SERVICE_PHOTOS,
  RATE_TYPE_OPTIONS,
  useUploadMyService,
  type PickedFile,
} from "../lib/api/myServices";
import { useTheme, useThemedStyles } from "../hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const GRID_GAP = 10;
const SCREEN_PADDING = 20;
const DASHBOARD = "/artisandashboard/home" as Href;

const formatNaira = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export default function UploadService() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tileSize = (width - SCREEN_PADDING * 2 - GRID_GAP * 2) / 3;
  const { show: showDialog, dialog } = useAppDialog();
  const upload = useUploadMyService();

  const [service, setService] = useState("");
  const [engagement, setEngagement] = useState("full-time");
  const [availability, setAvailability] = useState("available");
  const [description, setDescription] = useState("");
  const [area, setArea] = useState("");
  const [cityState, setCityState] = useState("");
  const [rate, setRate] = useState(""); // digits only
  const [rateType, setRateType] = useState("daily");
  const [included, setIncluded] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [video, setVideo] = useState<PickedFile | null>(null);

  const includedItems = included
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const helperMessage =
    service.trim().length < 3
      ? "Add the service name to continue"
      : !description.trim()
        ? "Add a description to continue"
        : !area.trim()
          ? "Add the area you cover to continue"
          : !cityState.trim()
            ? "Add your city and state to continue"
            : !(Number(rate) > 0)
              ? "Add a rate greater than 0 to continue"
              : includedItems.length === 0
                ? "Add at least one thing that’s included to continue"
                : photos.length < 1
                  ? "Add at least one photo of your work to continue"
                  : null;
  const canSubmit = !helperMessage;

  const permissionDialog = (what: string) =>
    showDialog({
      variant: "warning",
      title: "Permission needed",
      message: `Allow access in your settings to add ${what}.`,
      primaryLabel: "OK",
    });

  const addPhotos = async () => {
    const remaining = MAX_SERVICE_PHOTOS - photos.length;
    if (remaining <= 0) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return permissionDialog("photos");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled) {
      const picked = result.assets.map((a) => ({
        uri: a.uri,
        name: a.fileName ?? undefined,
        mimeType: a.mimeType ?? undefined,
      }));
      setPhotos((prev) => [...prev, ...picked].slice(0, MAX_SERVICE_PHOTOS));
    }
  };

  const addVideo = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return permissionDialog("a video");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["videos"],
      allowsMultipleSelection: false,
      videoMaxDuration: 60,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setVideo({
        uri: a.uri,
        name: a.fileName ?? undefined,
        mimeType: a.mimeType ?? "video/mp4",
      });
    }
  };

  const submit = async () => {
    if (!canSubmit || upload.isPending) return;
    try {
      const res = await upload.mutateAsync({
        service,
        engagement,
        description,
        area,
        cityState,
        rate,
        rateType,
        availability,
        whatsIncluded: includedItems,
        photos,
        video,
      });
      showDialog({
        variant: "success",
        title: "Service uploaded",
        message: res.message || "Your service is now live.",
        primaryLabel: "Done",
        onPrimary: () => router.replace(DASHBOARD),
      });
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not upload",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  const goBack = () => {
    if (upload.isPending) return;
    if (router.canGoBack()) router.back();
    else router.replace(DASHBOARD);
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable onPress={goBack} style={styles.backCircle} accessibilityLabel="Go back">
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Upload a service</Text>
            <Text style={styles.headerSub}>Show clients what you do and what you charge</Text>
          </View>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            <TextField
              label="What service do you offer?"
              required
              value={service}
              onChangeText={setService}
              placeholder="Residential plumbing"
              returnKeyType="next"
            />

            <FieldLabel label="Engagement" required />
            <View style={styles.chipRow}>
              {ENGAGEMENT_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={engagement === option.value}
                  onPress={() => setEngagement(option.value)}
                />
              ))}
            </View>

            <View style={{ marginTop: 24 }}>
              <FieldLabel label="Availability" required />
              <View style={styles.chipRow}>
                {AVAILABILITY_OPTIONS.map((option) => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    selected={availability === option.value}
                    onPress={() => setAvailability(option.value)}
                  />
                ))}
              </View>
            </View>

            <View style={{ marginTop: 24 }}>
              <TextField
                label="Description"
                required
                value={description}
                onChangeText={setDescription}
                placeholder="Describe your experience, tools and past jobs…"
                multiline
                textAlignVertical="top"
                style={styles.textArea}
              />
            </View>

            <TextField
              label="Area you cover"
              required
              value={area}
              onChangeText={setArea}
              placeholder="Ikeja"
              autoCapitalize="words"
              returnKeyType="next"
            />
            <TextField
              label="City / State"
              required
              value={cityState}
              onChangeText={setCityState}
              placeholder="Ikeja, Lagos"
              autoCapitalize="words"
              returnKeyType="next"
            />
            <TextField
              label="Your rate (₦)"
              required
              value={formatNaira(rate)}
              onChangeText={(text) => setRate(text.replace(/\D/g, ""))}
              placeholder="15,000"
              keyboardType="number-pad"
              maxLength={11}
            />
            <SelectField
              label="Rate per"
              required
              value={RATE_TYPE_OPTIONS.find((o) => o.value === rateType)?.label ?? ""}
              placeholder="Select"
              options={RATE_TYPE_OPTIONS.map((o) => o.label)}
              onSelect={(label) =>
                setRateType(RATE_TYPE_OPTIONS.find((o) => o.label === label)?.value ?? rateType)
              }
            />
            <TextField
              label="What’s included (one per line)"
              required
              value={included}
              onChangeText={setIncluded}
              placeholder={"Materials\nTransport\nCleanup"}
              multiline
              textAlignVertical="top"
              style={styles.textArea}
            />

            {/* Photos: 1 to 5 */}
            <FieldLabel
              label="Photos of your work"
              required
              right={`${photos.length}/${MAX_SERVICE_PHOTOS}`}
            />
            <Text style={styles.hint}>
              The first photo is the cover. Add at least one, up to {MAX_SERVICE_PHOTOS}.
            </Text>
            <View style={styles.photoGrid}>
              {photos.map((p, index) => (
                <View key={p.uri} style={[styles.photoTile, { width: tileSize, height: tileSize }]}>
                  <Image source={{ uri: p.uri }} style={styles.photo} contentFit="cover" />
                  {index === 0 && (
                    <View style={styles.coverBadge}>
                      <Text style={styles.coverBadgeText}>Cover</Text>
                    </View>
                  )}
                  <Pressable
                    style={styles.removeButton}
                    onPress={() => setPhotos((prev) => prev.filter((x) => x.uri !== p.uri))}
                    hitSlop={8}
                  >
                    <Feather name="x" size={12} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
              {photos.length < MAX_SERVICE_PHOTOS && (
                <Pressable
                  style={[styles.addTile, { width: tileSize, height: tileSize }]}
                  onPress={addPhotos}
                >
                  <Feather name="camera" size={22} color={ORANGE} />
                  <Text style={styles.addTileText}>Add photo</Text>
                </Pressable>
              )}
            </View>

            {/* Video: optional */}
            <View style={{ marginTop: 22 }}>
              <FieldLabel label="Video of your work (optional)" />
              {video ? (
                <View style={styles.videoRow}>
                  <Feather name="video" size={18} color={ORANGE} />
                  <Text style={styles.videoName} numberOfLines={1}>
                    {video.name ?? "Video selected"}
                  </Text>
                  <Pressable onPress={() => setVideo(null)} hitSlop={8}>
                    <Feather name="x" size={18} color={ORANGE} />
                  </Pressable>
                </View>
              ) : (
                <Pressable style={styles.videoRow} onPress={addVideo}>
                  <Feather name="video" size={18} color={ORANGE} />
                  <Text style={styles.videoName}>Add a video</Text>
                </Pressable>
              )}
            </View>

            {helperMessage && <Text style={styles.helper}>{helperMessage}</Text>}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <KycFooter
              nextLabel="Upload service"
              disabled={!canSubmit}
              loading={upload.isPending}
              onNext={submit}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 14,
    },
    backCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.w(0.12),
      backgroundColor: t.w(0.05),
    },
    headerTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 20, color: t.text },
    headerSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    content: { paddingHorizontal: SCREEN_PADDING, paddingTop: 6, paddingBottom: 24 },
    chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    textArea: { minHeight: 110, paddingTop: 14 },
    hint: {
      marginBottom: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: GRID_GAP },
    photoTile: { borderRadius: 18, overflow: "hidden" },
    photo: { width: "100%", height: "100%" },
    coverBadge: {
      position: "absolute",
      left: 6,
      bottom: 6,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      backgroundColor: "rgba(0,0,0,0.6)",
    },
    coverBadgeText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 10, color: "#FFFFFF" },
    removeButton: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.6)",
    },
    addTile: {
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(255,133,0,0.5)",
      backgroundColor: "rgba(255,133,0,0.08)",
    },
    addTileText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: ORANGE },
    videoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.w(0.1),
      backgroundColor: t.w(0.04),
    },
    videoName: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },
    helper: {
      marginTop: 18,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
    footer: {
      paddingHorizontal: SCREEN_PADDING,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: t.w(0.06),
    },
  });