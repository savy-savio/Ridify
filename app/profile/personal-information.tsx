import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH } from "../../components/auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import { PickedImage } from "../../lib/api/types";
import { formatPhoneDisplay, isValidFullName } from "../../lib/format";
import { firstImage } from "../../lib/image";
import { useUserStore } from "../../store/user-store";
import { useProfile } from "../context/profilecontext";

/* ----------------------------- Colours ----------------------------- */
const ORANGE = AUTH.orange;
const ORANGE_SOFT = "rgba(255,133,0,0.14)";

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "?";

const GENDER_OPTIONS = ["Female", "Male", "Prefer not to say"];
const ABOUT_MAX = 300;

// ---------- helpers ----------

const formatDob = (text: string) => {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

const isValidDob = (value: string) => {
  if (!value) return true; // optional
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return false;
  }
  return year >= 1900 && date <= new Date();
};

// The server accepts JPG, JPEG and PNG only
const toPickedImage = (
  asset: ImagePicker.ImagePickerAsset,
): PickedImage | null => {
  const ext = (asset.uri.split("?")[0].split(".").pop() ?? "").toLowerCase();
  const mime =
    asset.mimeType ??
    (ext === "png"
      ? "image/png"
      : ext === "jpg" || ext === "jpeg"
        ? "image/jpeg"
        : "");
  if (!["image/jpeg", "image/jpg", "image/png"].includes(mime)) return null;
  const fileExt = mime === "image/png" ? "png" : "jpg";
  return {
    uri: asset.uri,
    name: asset.fileName ?? `profile.${fileExt}`,
    type: mime === "image/jpg" ? "image/jpeg" : mime,
  };
};

// ---------- reusable field ----------

interface FieldProps extends TextInputProps {
  label: string;
  icon: keyof typeof Feather.glyphMap;
  error?: string;
  /** Shown but can't be edited (the API doesn't allow changing it) */
  locked?: boolean;
}

const Field = ({
  label,
  icon,
  error,
  locked,
  style,
  ...inputProps
}: FieldProps) => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.fieldBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          focused && styles.inputRowFocused,
          !!error && styles.inputRowError,
          locked && styles.inputRowLocked,
        ]}
      >
        <Feather name={icon} size={18} color={ORANGE} />
        <TextInput
          {...inputProps}
          editable={!locked}
          style={[styles.input, locked && styles.inputLocked, style]}
          placeholderTextColor={th.placeholder}
          selectionColor={ORANGE}
          onFocus={(e) => {
            setFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            inputProps.onBlur?.(e);
          }}
        />
        {locked && <Feather name="lock" size={14} color={th.w(0.4)} />}
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
};

// ---------- reusable bottom sheet ----------

interface SheetModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

const SheetModal = ({
  visible,
  onClose,
  title,
  subtitle,
  children,
}: SheetModalProps) => {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
        >
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>{title}</Text>
          {!!subtitle && <Text style={styles.sheetSubtitle}>{subtitle}</Text>}
          {children}
        </View>
      </View>
    </Modal>
  );
};

// ---------- reusable dialog (replaces system alerts) ----------

type DialogTone = "danger" | "warning" | "info";
type DialogActionStyle = "primary" | "secondary" | "danger";

interface DialogAction {
  label: string;
  style?: DialogActionStyle;
  onPress?: () => void;
}

interface DialogConfig {
  tone?: DialogTone;
  icon: keyof typeof Feather.glyphMap;
  title: string;
  message: string;
  actions: DialogAction[];
}

interface DialogModalProps {
  config: DialogConfig | null;
  onClose: () => void;
}

const DialogModal = ({ config, onClose }: DialogModalProps) => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const tone = config?.tone ?? "info";
  const iconColor = tone === "danger" ? th.red : ORANGE;
  const iconBg = tone === "danger" ? th.redSoft : ORANGE_SOFT;
  const inRow = (config?.actions.length ?? 0) === 2;

  return (
    <Modal
      visible={!!config}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.dialogBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        {config && (
          <View style={styles.dialogCard}>
            <View
              style={[styles.dialogIconCircle, { backgroundColor: iconBg }]}
            >
              <Feather name={config.icon} size={24} color={iconColor} />
            </View>
            <Text style={styles.dialogTitle}>{config.title}</Text>
            <Text style={styles.dialogMessage}>{config.message}</Text>

            <View
              style={[styles.dialogActions, inRow && styles.dialogActionsRow]}
            >
              {config.actions.map((action) => {
                const kind = action.style ?? "secondary";
                return (
                  <Pressable
                    key={action.label}
                    style={({ pressed }) => [
                      styles.dialogButton,
                      inRow && styles.dialogButtonRow,
                      kind === "primary" && styles.dialogButtonPrimary,
                      kind === "secondary" && styles.dialogButtonSecondary,
                      kind === "danger" && styles.dialogButtonDanger,
                      pressed && { opacity: 0.85 },
                    ]}
                    onPress={() => {
                      onClose();
                      action.onPress?.();
                    }}
                  >
                    <Text
                      style={[
                        styles.dialogButtonText,
                        kind === "primary" && styles.dialogButtonTextPrimary,
                        kind === "danger" && styles.dialogButtonTextDanger,
                      ]}
                    >
                      {action.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

// ---------- screen ----------

interface FormState {
  fullName: string;
  city: string;
  dob: string;
  gender: string;
  about: string;
}

const PersonalInformation = () => {
  const { theme: th } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // Name, email, phone and photo live on the server...
  const account = useUserStore((s) => s.profile);
  const fetchAccount = useUserStore((s) => s.fetchProfile);
  const saveAccount = useUserStore((s) => s.updateProfile);
  // ...the rest is kept on the phone (the API has no fields for it yet)
  const { profile: extras, updateProfile: saveExtras } = useProfile();

  const [form, setForm] = useState<FormState>({
    fullName: account?.fullName ?? "",
    city: extras.city,
    dob: extras.dob,
    gender: extras.gender,
    about: extras.about,
  });
  const [pickedImage, setPickedImage] = useState<PickedImage | null>(null);
  const [errors, setErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [photoSheetVisible, setPhotoSheetVisible] = useState(false);
  const [dialog, setDialog] = useState<DialogConfig | null>(null);
  const [aboutFocused, setAboutFocused] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const showDialog = (config: DialogConfig) => {
    Keyboard.dismiss();
    setDialog(config);
  };

  // Track the keyboard so the layout goes back to normal when it closes
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (e) =>
      setKeyboardHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const keyboardOpen = keyboardHeight > 0;

  // If we opened this screen before the profile was loaded, load it now
  useEffect(() => {
    if (account) return;
    fetchAccount()
      .then((p) =>
        setForm((prev) =>
          prev.fullName ? prev : { ...prev, fullName: p.fullName },
        ),
      )
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const hasChanges =
    !!pickedImage ||
    form.fullName.trim() !== (account?.fullName ?? "").trim() ||
    form.city.trim() !== extras.city.trim() ||
    form.dob.trim() !== extras.dob.trim() ||
    form.gender !== extras.gender ||
    form.about.trim() !== extras.about.trim();

  const handleBack = () => {
    if (!hasChanges || saving) {
      router.back();
      return;
    }
    showDialog({
      tone: "warning",
      icon: "edit-3",
      title: "Discard changes?",
      message:
        "You have unsaved changes. If you leave now, your edits will be lost.",
      actions: [
        { label: "Keep editing", style: "secondary" },
        { label: "Discard", style: "danger", onPress: () => router.back() },
      ],
    });
  };

  const pickAvatar = async (source: "library" | "camera") => {
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      showDialog({
        tone: "warning",
        icon: source === "camera" ? "camera" : "image",
        title:
          source === "camera" ? "Camera access needed" : "Photo access needed",
        message:
          source === "camera"
            ? "Allow camera access in your settings so you can take a profile photo."
            : "Allow photo access in your settings so you can choose a profile photo.",
        actions: [
          { label: "Not now", style: "secondary" },
          {
            label: "Open settings",
            style: "primary",
            onPress: () => Linking.openSettings(),
          },
        ],
      });
      return;
    }

    const options = { allowsEditing: false, quality: 0.8 };
    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({
            ...options,
            mediaTypes: ["images"],
          });

    if (result.canceled) return;

    const image = toPickedImage(result.assets[0]);
    if (!image) {
      showDialog({
        tone: "warning",
        icon: "image",
        title: "Unsupported photo",
        message: "Please choose a JPG or PNG photo.",
        actions: [{ label: "Got it", style: "primary" }],
      });
      return;
    }
    setPickedImage(image);
  };

  const handleChangePhoto = () => {
    Keyboard.dismiss();
    setPhotoSheetVisible(true);
  };

  // Close the sheet first, then open the picker (iOS can't present
  // the picker while another modal is still on screen)
  const handlePhotoOption = (source: "library" | "camera") => {
    setPhotoSheetVisible(false);
    setTimeout(() => pickAvatar(source), 350);
  };

  const validate = () => {
    const next: typeof errors = {};
    if (!isValidFullName(form.fullName)) {
      next.fullName = "Enter your first and last name";
    }
    if (!isValidDob(form.dob.trim())) {
      next.dob = "Use the format DD/MM/YYYY";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (saving || !validate()) return;
    setSaving(true);
    try {
      const nameChanged =
        form.fullName.trim() !== (account?.fullName ?? "").trim();

      // Name and photo go to the server
      if (nameChanged || pickedImage) {
        await saveAccount({
          fullName: form.fullName.trim().replace(/\s+/g, " "),
          image: pickedImage ?? undefined,
        });
      }

      // The rest is saved on the phone
      saveExtras({
        city: form.city.trim(),
        dob: form.dob.trim(),
        gender: form.gender,
        about: form.about.trim(),
      });

      router.back();
    } catch (e) {
      showDialog({
        tone: "danger",
        icon: "alert-triangle",
        title: "Couldn't save your changes",
        message: getErrorMessage(e),
        actions: [
          { label: "Close", style: "secondary" },
          {
            label: "Try again",
            style: "primary",
            onPress: () => setTimeout(handleSave, 300),
          },
        ],
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        style={th.statusBar}
        backgroundColor={th.bgTop}
        translucent={false}
      />

      <SafeAreaView style={styles.flex} edges={["top", "left", "right"]}>
        {/* iOS: KeyboardAvoidingView. Android: manual padding that returns to 0 when the keyboard closes */}
        <KeyboardAvoidingView
          style={[
            styles.flex,
            Platform.OS === "android" && { paddingBottom: keyboardHeight },
          ]}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {/* Fixed header */}
          <View style={styles.header}>
            <Pressable
              style={styles.circleButton}
              onPress={handleBack}
              accessibilityLabel="Go back"
            >
              <Feather name="chevron-left" size={22} color={th.text} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Personal information</Text>
              <Text style={styles.headerSubtitle}>
                Keep your details up to date
              </Text>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: keyboardOpen ? 40 : 24 },
            ]}
          >
            {/* Photo card */}
            <View style={styles.photoCard}>
              <View style={styles.avatarRing}>
                {pickedImage?.uri || firstImage(account?.image) ? (
                  <Image
                    source={{
                      uri: pickedImage?.uri || firstImage(account?.image),
                    }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>
                      {initialsOf(account?.fullName)}
                    </Text>
                  </View>
                )}
                <Pressable
                  style={styles.cameraButton}
                  onPress={handleChangePhoto}
                  accessibilityLabel="Change profile photo"
                >
                  <Feather name="camera" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
              <Text style={styles.photoName} numberOfLines={1}>
                {account?.fullName || "Your profile"}
              </Text>
              {!!account?.email && (
                <Text style={styles.photoEmail} numberOfLines={1}>
                  {account.email}
                </Text>
              )}
              <Pressable onPress={handleChangePhoto} hitSlop={8}>
                <Text style={styles.changePhoto}>
                  {pickedImage ? "Choose a different photo" : "Change photo"}
                </Text>
              </Pressable>
            </View>

            {/* Account details */}
            <Text style={styles.sectionLabel}>ACCOUNT DETAILS</Text>
            <Field
              label="Full name"
              icon="user"
              value={form.fullName}
              onChangeText={(t) => setField("fullName", t)}
              error={errors.fullName}
              autoCapitalize="words"
              placeholder="Your full name"
            />
            <Field
              label="Email address"
              icon="mail"
              value={account?.email ?? ""}
              locked
            />
            <Field
              label="Phone number"
              icon="phone"
              value={formatPhoneDisplay(account?.phoneNumber ?? "")}
              locked
            />

            {/* Personal details */}
            <Text style={styles.sectionLabel}>PERSONAL DETAILS</Text>
            <Field
              label="City / Area"
              icon="map-pin"
              value={form.city}
              onChangeText={(t) => setField("city", t)}
              autoCapitalize="words"
              placeholder="Lekki, Lagos"
            />
            <Field
              label="Date of birth"
              icon="calendar"
              value={form.dob}
              onChangeText={(t) => setField("dob", formatDob(t))}
              error={errors.dob}
              keyboardType="number-pad"
              maxLength={10}
              placeholder="DD/MM/YYYY"
            />

            {/* Gender */}
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Gender</Text>
              <Pressable
                style={[styles.inputRow, styles.selectRow]}
                onPress={() => {
                  Keyboard.dismiss();
                  setGenderModalVisible(true);
                }}
              >
                <Feather name="users" size={18} color={ORANGE} />
                <Text
                  style={[
                    styles.input,
                    !form.gender && styles.selectPlaceholder,
                  ]}
                >
                  {form.gender || "Select gender"}
                </Text>
                <Feather name="chevron-down" size={18} color={th.muted} />
              </Pressable>
            </View>

            {/* About */}
            <Text style={styles.sectionLabel}>ABOUT YOU</Text>
            <View style={styles.fieldBlock}>
              <TextInput
                style={[
                  styles.textArea,
                  aboutFocused && styles.inputRowFocused,
                ]}
                value={form.about}
                onChangeText={(t) => setField("about", t)}
                onFocus={() => setAboutFocused(true)}
                onBlur={() => setAboutFocused(false)}
                placeholder="Tell people a bit about yourself"
                placeholderTextColor={th.placeholder}
                selectionColor={ORANGE}
                multiline
                maxLength={ABOUT_MAX}
                textAlignVertical="top"
              />
              <Text style={styles.counter}>
                {form.about.length}/{ABOUT_MAX}
              </Text>
            </View>
          </ScrollView>

          {/* Fixed save bar */}
          <View style={styles.footer}>
            <Pressable
              style={[
                styles.saveButton,
                hasChanges ? styles.saveEnabled : styles.saveDisabled,
              ]}
              onPress={handleSave}
              disabled={!hasChanges || saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveText}>Save changes</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>

        {/* Profile photo sheet */}
        <SheetModal
          visible={photoSheetVisible}
          onClose={() => setPhotoSheetVisible(false)}
          title="Profile photo"
          subtitle="Choose how you want to add your photo"
        >
          <Pressable
            style={({ pressed }) => [
              styles.sheetOption,
              pressed && styles.sheetOptionPressed,
            ]}
            onPress={() => handlePhotoOption("library")}
          >
            <View style={styles.sheetIconCircle}>
              <Feather name="image" size={20} color={ORANGE} />
            </View>
            <View style={styles.sheetOptionText}>
              <Text style={styles.sheetOptionTitle}>Choose from library</Text>
              <Text style={styles.sheetOptionHint}>
                Select a JPG or PNG photo
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={th.w(0.45)} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.sheetOption,
              pressed && styles.sheetOptionPressed,
            ]}
            onPress={() => handlePhotoOption("camera")}
          >
            <View style={styles.sheetIconCircle}>
              <Feather name="camera" size={20} color={ORANGE} />
            </View>
            <View style={styles.sheetOptionText}>
              <Text style={styles.sheetOptionTitle}>Take a photo</Text>
              <Text style={styles.sheetOptionHint}>
                Use your camera right now
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={th.w(0.45)} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.sheetCancel,
              pressed && { opacity: 0.8 },
            ]}
            onPress={() => setPhotoSheetVisible(false)}
          >
            <Text style={styles.sheetCancelText}>Cancel</Text>
          </Pressable>
        </SheetModal>

        {/* Gender sheet */}
        <SheetModal
          visible={genderModalVisible}
          onClose={() => setGenderModalVisible(false)}
          title="Gender"
          subtitle="Select the option that suits you"
        >
          {GENDER_OPTIONS.map((option) => {
            const active = option === form.gender;
            return (
              <Pressable
                key={option}
                style={({ pressed }) => [
                  styles.sheetOption,
                  active && styles.sheetOptionActive,
                  pressed && styles.sheetOptionPressed,
                ]}
                onPress={() => {
                  setField("gender", option);
                  setGenderModalVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.genderOptionText,
                    active && styles.genderOptionTextActive,
                  ]}
                >
                  {option}
                </Text>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active && <Feather name="check" size={13} color="#FFFFFF" />}
                </View>
              </Pressable>
            );
          })}
        </SheetModal>

        {/* Confirmation / error dialog */}
        <DialogModal config={dialog} onClose={() => setDialog(null)} />
      </SafeAreaView>
    </View>
  );
};

export default PersonalInformation;

const makeStyles = (th: AppTheme) =>
  StyleSheet.create({
    flex: { flex: 1 },
    container: { flex: 1, backgroundColor: th.bg },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 20,
      paddingTop: 10,
      paddingBottom: 14,
      borderBottomWidth: 1,
      borderBottomColor: th.w(0.07),
      backgroundColor: th.bg,
    },
    circleButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: th.card,
      borderWidth: 1,
      borderColor: th.cardBorder,
      justifyContent: "center",
      alignItems: "center",
    },
    headerText: { flex: 1 },
    headerTitle: {
      fontSize: 20,
      letterSpacing: -0.3,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    headerSubtitle: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      marginTop: 2,
    },

    scrollContent: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 24 },

    photoCard: {
      alignItems: "center",
      paddingVertical: 22,
      paddingHorizontal: 16,
      borderRadius: 24,
      backgroundColor: th.card,
      borderWidth: 1,
      borderColor: th.cardBorder,
    },
    avatarRing: {
      width: 104,
      height: 104,
      borderRadius: 52,
      padding: 3,
      borderWidth: 2.5,
      borderColor: ORANGE,
    },
    avatar: { width: "100%", height: "100%", borderRadius: 48 },
    avatarFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: th.orangeSoft,
    },
    avatarText: {
      fontSize: 32,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.accentText,
    },
    cameraButton: {
      position: "absolute",
      right: -2,
      bottom: -2,
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: ORANGE,
      borderWidth: 3,
      borderColor: th.card,
      justifyContent: "center",
      alignItems: "center",
    },
    photoName: {
      marginTop: 14,
      maxWidth: "90%",
      fontSize: 18,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    photoEmail: {
      marginTop: 3,
      maxWidth: "90%",
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
    },
    changePhoto: {
      marginTop: 12,
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.accentText,
    },

    sectionLabel: {
      marginTop: 26,
      marginBottom: 12,
      marginLeft: 4,
      fontSize: 12,
      letterSpacing: 1.5,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.w(0.5),
    },

    fieldBlock: { marginBottom: 16 },
    fieldLabel: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.textSoft,
      marginBottom: 8,
      marginLeft: 2,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 54,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: th.cardBorder,
      backgroundColor: th.card,
      paddingHorizontal: 16,
    },
    inputRowFocused: { borderColor: ORANGE },
    inputRowError: { borderColor: th.red },
    inputRowLocked: { backgroundColor: th.w(0.03) },
    input: {
      flex: 1,
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Medium",
      color: th.text,
      padding: 0,
    },
    inputLocked: { color: th.w(0.5) },
    selectRow: { paddingHorizontal: 16 },
    selectPlaceholder: { color: th.placeholder },
    errorText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Medium",
      color: th.red,
      marginTop: 6,
      marginLeft: 4,
    },
    textArea: {
      minHeight: 110,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: th.cardBorder,
      backgroundColor: th.card,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 12,
      fontSize: 15,
      lineHeight: 22,
      fontFamily: "PlusJakartaSans-Medium",
      color: th.text,
    },
    counter: {
      alignSelf: "flex-end",
      fontSize: 11,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      marginTop: 6,
    },

    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 24,
      borderTopWidth: 1,
      borderTopColor: th.w(0.07),
      backgroundColor: th.bg,
    },
    saveButton: {
      height: 56,
      borderRadius: 18,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: ORANGE,
    },
    saveEnabled: { opacity: 1 },
    saveDisabled: { opacity: 0.4 },
    saveText: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Bold",
      color: "#FFFFFF",
    },

    /* ---- Bottom sheet ---- */
    sheetBackdrop: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.55)",
    },
    sheet: {
      backgroundColor: th.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderColor: th.cardBorder,
      paddingHorizontal: 20,
      paddingTop: 10,
    },
    sheetHandle: {
      alignSelf: "center",
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: th.w(0.2),
      marginBottom: 18,
    },
    sheetTitle: {
      fontSize: 18,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
    },
    sheetSubtitle: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      marginTop: 4,
    },
    sheetOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 12,
      minHeight: 56,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: th.cardBorder,
      backgroundColor: th.card,
      marginTop: 10,
    },
    sheetOptionActive: { borderColor: ORANGE },
    sheetOptionPressed: { opacity: 0.8 },
    sheetIconCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE_SOFT,
    },
    sheetOptionText: { flex: 1, gap: 2 },
    sheetOptionTitle: {
      fontSize: 15,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.text,
    },
    sheetOptionHint: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
    },
    sheetCancel: {
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 14,
      backgroundColor: th.w(0.06),
    },
    sheetCancelText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.text,
    },

    /* Gender options */
    genderOptionText: {
      flex: 1,
      paddingLeft: 6,
      fontSize: 15,
      fontFamily: "PlusJakartaSans-Medium",
      color: th.text,
    },
    genderOptionTextActive: { fontFamily: "PlusJakartaSans-Bold" },
    radio: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 1.5,
      borderColor: th.w(0.3),
      alignItems: "center",
      justifyContent: "center",
      marginRight: 4,
    },
    radioActive: { backgroundColor: ORANGE, borderColor: ORANGE },

    /* ---- Dialog ---- */
    dialogBackdrop: {
      flex: 1,
      justifyContent: "center",
      paddingHorizontal: 28,
      backgroundColor: "rgba(0,0,0,0.6)",
    },
    dialogCard: {
      alignItems: "center",
      backgroundColor: th.sheet,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: th.cardBorder,
      paddingHorizontal: 22,
      paddingTop: 26,
      paddingBottom: 22,
    },
    dialogIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    dialogTitle: {
      fontSize: 18,
      fontFamily: "PlusJakartaSans-Bold",
      color: th.text,
      textAlign: "center",
    },
    dialogMessage: {
      marginTop: 8,
      fontSize: 14,
      lineHeight: 20,
      fontFamily: "PlusJakartaSans-Regular",
      color: th.muted,
      textAlign: "center",
    },
    dialogActions: { alignSelf: "stretch", gap: 10, marginTop: 22 },
    dialogActionsRow: { flexDirection: "row" },
    dialogButton: {
      height: 50,
      borderRadius: 25,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 16,
    },
    dialogButtonRow: { flex: 1 },
    dialogButtonPrimary: { backgroundColor: th.btn },
    dialogButtonSecondary: { backgroundColor: th.w(0.06) },
    dialogButtonDanger: {
      backgroundColor: th.redSoft,
      borderWidth: 1,
      borderColor: "rgba(248,113,113,0.28)",
    },
    dialogButtonText: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: th.text,
    },
    dialogButtonTextPrimary: { color: th.onBtn },
    dialogButtonTextDanger: { color: th.red },
  });
