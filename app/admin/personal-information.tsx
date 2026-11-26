import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Avatar } from "../../components/admin/ui";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import type { PickedImage } from "../../lib/api/types";
import { formatPhoneDisplay, isValidFullName } from "../../lib/format";
import { useUserStore } from "../../store/user-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;

// The server accepts JPG, JPEG and PNG only
const toPickedImage = (asset: ImagePicker.ImagePickerAsset): PickedImage | null => {
  const ext = (asset.uri.split("?")[0].split(".").pop() ?? "").toLowerCase();
  const mime =
    asset.mimeType ??
    (ext === "png" ? "image/png" : ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "");
  if (!["image/jpeg", "image/jpg", "image/png"].includes(mime)) return null;
  const fileExt = mime === "image/png" ? "png" : "jpg";
  return {
    uri: asset.uri,
    name: asset.fileName ?? `profile.${fileExt}`,
    type: mime === "image/jpg" ? "image/jpeg" : mime,
  };
};

export default function AdminPersonalInformation() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const profile = useUserStore((s) => s.profile);
  const saveProfile = useUserStore((s) => s.updateProfile);
  const { show: showDialog, dialog } = useAppDialog();

  const [fullName, setFullName] = useState(profile?.fullName ?? "");
  const [picked, setPicked] = useState<PickedImage | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const hasChanges =
    !!picked || fullName.trim() !== (profile?.fullName ?? "").trim();

  const goBack = () => {
    if (!hasChanges || saving) return router.back();
    showDialog({
      variant: "warning",
      title: "Discard changes?",
      message: "Your edits have not been saved.",
      primaryLabel: "Discard",
      primaryDestructive: true,
      onPrimary: () => router.back(),
      secondaryLabel: "Keep editing",
    });
  };

  const pick = async (source: "library" | "camera") => {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog({
        variant: "warning",
        title: "Permission needed",
        message:
          source === "camera"
            ? "Allow camera access in your settings to take a photo."
            : "Allow photo access in your settings to choose a photo.",
        primaryLabel: "OK",
      });
      return;
    }
    const options = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.8 };
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({ ...options, mediaTypes: ["images"] });
    if (result.canceled) return;

    const image = toPickedImage(result.assets[0]);
    if (!image) {
      showDialog({
        variant: "error",
        title: "Unsupported photo",
        message: "Please choose a JPG or PNG photo.",
        primaryLabel: "OK",
      });
      return;
    }
    setPicked(image);
  };

  // wait for the dialog to finish closing before opening the picker (needed on iOS)
  const pickAfterClose = (source: "library" | "camera") => {
    setTimeout(() => {
      pick(source);
    }, 350);
  };

  const changePhoto = () =>
    showDialog({
      variant: "info",
      title: "Profile photo",
      message: "Where would you like to get your new photo from?",
      showClose: true,
      primaryLabel: "Library",
      onPrimary: () => pickAfterClose("library"),
      secondaryLabel: "Camera",
      onSecondary: () => pickAfterClose("camera"),
    });

  const save = async () => {
    if (saving || !hasChanges) return;
    if (!isValidFullName(fullName)) {
      setError("Enter your first and last name");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await saveProfile({
        fullName: fullName.trim().replace(/\s+/g, " "),
        image: picked ?? undefined,
      });
      router.back();
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not save your changes",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    } finally {
      setSaving(false);
    }
  };

  const avatarUri = picked?.uri ?? profile?.image ?? undefined;

  const locked = (label: string, icon: keyof typeof Feather.glyphMap, value: string) => (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputRow, styles.inputRowLocked]}>
        <Feather name={icon} size={18} color={ORANGE} />
        <TextInput style={[styles.input, { color: t.w(0.5) }]} value={value} editable={false} />
        <Feather name="lock" size={14} color={t.w(0.4)} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.header}>
            <Pressable style={styles.circleButton} onPress={goBack}>
              <Feather name="chevron-left" size={22} color={t.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Personal information</Text>
              <Text style={styles.headerSubtitle}>Keep your admin details up to date</Text>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.avatarSection}>
              <View>
                <Avatar
                  key={avatarUri ?? "none"}
                  name={fullName || "Admin"}
                  size={96}
                  image={avatarUri}
                />
                <Pressable style={styles.cameraButton} onPress={changePhoto}>
                  <Feather name="camera" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Full name</Text>
              <View style={[styles.inputRow, !!error && styles.inputRowError]}>
                <Feather name="user" size={18} color={ORANGE} />
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={(v) => {
                    setFullName(v);
                    if (error) setError("");
                  }}
                  autoCapitalize="words"
                  placeholder="Your full name"
                  placeholderTextColor={t.placeholder}
                  selectionColor={ORANGE}
                />
              </View>
              {!!error && <Text style={styles.errorText}>{error}</Text>}
            </View>

            {locked("Email address", "mail", profile?.email ?? "")}
            {locked("Phone number", "phone", formatPhoneDisplay(profile?.phoneNumber ?? ""))}
            {locked("Role", "shield", "Admin")}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              style={[styles.saveButton, !hasChanges && { opacity: 0.45 }]}
              onPress={save}
              disabled={!hasChanges || saving}
            >
              {saving ? (
                <ActivityIndicator color={t.onBtn} />
              ) : (
                <Text style={styles.saveText}>SAVE CHANGES</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.bg },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 12,
    },
    circleButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      justifyContent: "center",
      alignItems: "center",
    },
    headerTitle: { fontSize: 18, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    headerSubtitle: { fontSize: 12, fontFamily: "PlusJakartaSans-Regular", color: t.muted, marginTop: 1 },
    scrollContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24 },
    avatarSection: { alignItems: "center", marginBottom: 24 },
    cameraButton: {
      position: "absolute",
      right: -4,
      bottom: -4,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: ORANGE,
      borderWidth: 2,
      borderColor: t.bg,
      justifyContent: "center",
      alignItems: "center",
    },
    fieldBlock: { marginBottom: 18 },
    fieldLabel: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.w(0.85),
      letterSpacing: 0.4,
      marginBottom: 8,
      marginLeft: 4,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 54,
      borderRadius: 27,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      paddingHorizontal: 18,
    },
    inputRowLocked: { backgroundColor: t.w(0.03) },
    inputRowError: { borderColor: t.red },
    input: {
      flex: 1,
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.text,
      padding: 0,
    },
    errorText: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.red,
      marginTop: 6,
      marginLeft: 8,
    },
    footer: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 28 },
    saveButton: {
      height: 56,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: t.btn,
    },
    saveText: {
      fontSize: 13,
      letterSpacing: 2,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.onBtn,
    },
  });