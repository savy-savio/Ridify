import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AUTH,
  AuthBackground,
  FormError,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useApplyJob, useOneJob } from "../../lib/api/queries/job";
import type { ApplyJobFile } from "../../lib/api/types";
import { useUserStore } from "../../store/user-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;
const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

type PickedFile = ApplyJobFile & { size?: number };
type FileKey = "cv" | "coverLetter";

/* ------------------------------ Helpers ------------------------------ */

const formatSize = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const fileKind = (name?: string) => {
  const ext = (name ?? "").split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "PDF";
  if (ext === "doc" || ext === "docx") return "Word";
  return "Document";
};

/** A titled card. Defined outside the screen so the inputs inside never remount while typing. */
function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {!!hint && <Text style={styles.sectionHint}>{hint}</Text>}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

/**
 * Apply for a job: your details, your CV and cover letter, and an optional note.
 * Open it with:
 * router.push({ pathname: "/jobs/apply", params: { jobId, title } })
 * (jobId is required, title is only shown at the top)
 */
export default function ApplyForJob() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { jobId, title } = useLocalSearchParams<{
    jobId: string;
    title?: string;
  }>();
  const apply = useApplyJob();
  const jobQuery = useOneJob(jobId); // already loaded when you came from the job page
  const { show: showDialog, dialog } = useAppDialog();

  const job = jobQuery.data?.data;
  const jobTitle = job?.jobTitle || title || "this job";

  // start with what we already know about the user
  const profile = useUserStore((s) => s.profile);
  const [fullname, setFullname] = useState(profile?.fullName ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [description, setDescription] = useState("");
  const [cv, setCv] = useState<PickedFile | null>(null);
  const [coverLetter, setCoverLetter] = useState<PickedFile | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [focused, setFocused] = useState<string | null>(null);

  const clearError = (key: string) => {
    setFormError("");
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const pickFile = async (key: FileKey) => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: DOC_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (asset.size && asset.size > MAX_BYTES) {
        showDialog({
          variant: "warning",
          title: "File too large",
          message: "Please choose a file under 5MB.",
          primaryLabel: "OK",
        });
        return;
      }
      const file: PickedFile = {
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        size: asset.size,
      };
      if (key === "cv") setCv(file);
      else setCoverLetter(file);
      clearError(key);
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open files",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  const submit = () => {
    setFormError("");
    const next: Record<string, string> = {};
    if (!jobId) {
      setFormError("This job could not be found.");
      return;
    }
    if (!fullname.trim()) next.fullname = "Enter your full name.";
    if (!email.trim()) next.email = "Enter your email address.";
    else if (!EMAIL_RE.test(email.trim())) next.email = "Enter a valid email address.";
    if (!cv) next.cv = "Add your CV.";
    if (!coverLetter) next.coverLetter = "Add your cover letter.";
    setErrors(next);
    if (Object.keys(next).length > 0 || !cv || !coverLetter) return;

    apply.mutate(
      { jobId, fullname, email, description, cv, coverLetter },
      {
        onSuccess: (res) =>
          showDialog({
            variant: "success",
            title: "Application sent!",
            message: res.message || "Your application was sent to the employer.",
            primaryLabel: "Done",
            onPrimary: () => router.back(),
          }),
        onError: (e) => setFormError(getErrorMessage(e)),
      },
    );
  };

  /* A plain function (not a component) so typing never loses the keyboard */
  const field = (opts: {
    key: string;
    label: string;
    icon: React.ComponentProps<typeof Feather>["name"];
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    error?: string;
    multiline?: boolean;
    keyboardType?: "default" | "email-address";
    autoCapitalize?: "none" | "words" | "sentences";
  }) => (
    <View>
      <Text style={styles.fieldLabel}>{opts.label}</Text>
      <View
        style={[
          styles.inputWrap,
          opts.multiline && styles.inputWrapMulti,
          focused === opts.key && styles.inputFocused,
          !!opts.error && styles.inputError,
        ]}
      >
        <Feather
          name={opts.icon}
          size={18}
          color={focused === opts.key ? ORANGE : t.muted}
          style={opts.multiline ? { marginTop: 14 } : undefined}
        />
        <TextInput
          style={[styles.input, opts.multiline && styles.inputMulti]}
          value={opts.value}
          onChangeText={opts.onChange}
          placeholder={opts.placeholder}
          placeholderTextColor={t.w(0.4)}
          selectionColor={ORANGE}
          keyboardType={opts.keyboardType ?? "default"}
          autoCapitalize={opts.autoCapitalize ?? "sentences"}
          autoCorrect={opts.keyboardType !== "email-address"}
          multiline={opts.multiline}
          editable={!apply.isPending}
          onFocus={() => setFocused(opts.key)}
          onBlur={() => setFocused((f) => (f === opts.key ? null : f))}
        />
      </View>
      {!!opts.error && <Text style={styles.errorText}>{opts.error}</Text>}
    </View>
  );

  const fileCard = (opts: {
    key: FileKey;
    label: string;
    file: PickedFile | null;
    error?: string;
    onClear: () => void;
  }) => (
    <View>
      <Text style={styles.fieldLabel}>{opts.label}</Text>
      {opts.file ? (
        <View style={styles.fileCard}>
          <View style={styles.fileIconSolid}>
            <Feather name="file-text" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {opts.file.name || "Selected file"}
            </Text>
            <Text style={styles.fileMeta}>
              {[fileKind(opts.file.name), formatSize(opts.file.size)].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <Pressable
            hitSlop={8}
            onPress={() => pickFile(opts.key)}
            disabled={apply.isPending}
            style={styles.fileAction}
          >
            <Text style={styles.fileActionText}>Replace</Text>
          </Pressable>
          <Pressable hitSlop={10} onPress={opts.onClear} disabled={apply.isPending}>
            <Feather name="x" size={18} color={t.muted} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={({ pressed }) => [
            styles.dropzone,
            !!opts.error && styles.dropzoneError,
            pressed && { opacity: 0.9 },
          ]}
          onPress={() => pickFile(opts.key)}
          disabled={apply.isPending}
        >
          <View style={styles.dropIcon}>
            <Feather name="upload" size={20} color={t.accentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.dropTitle}>Upload {opts.label.toLowerCase()}</Text>
            <Text style={styles.dropHint}>PDF or Word · up to 5 MB</Text>
          </View>
          <Feather name="plus" size={18} color={ORANGE} />
        </Pressable>
      )}
      {!!opts.error && <Text style={styles.errorText}>{opts.error}</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style={t.statusBar} backgroundColor={t.bgTop} translucent={false} />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={8}>
            <Feather name="chevron-left" size={20} color={t.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Apply for job</Text>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            {/* The job you are applying for */}
            <View style={styles.jobCard}>
              {job?.image ? (
                <Image source={{ uri: job.image }} style={styles.jobThumb} contentFit="cover" />
              ) : (
                <View style={[styles.jobThumb, styles.jobThumbFallback]}>
                  <Feather name="briefcase" size={22} color={t.accentText} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.jobLabel}>YOU ARE APPLYING FOR</Text>
                <Text style={styles.jobTitle} numberOfLines={2}>
                  {jobTitle}
                </Text>
                {!!job?.experience && (
                  <View style={styles.chip}>
                    <Feather name="clock" size={11} color={ORANGE} />
                    <Text style={styles.chipText} numberOfLines={1}>
                      {job.experience}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <Section title="Your details" hint="The employer will use these to contact you.">
              {field({
                key: "fullname",
                label: "Full name",
                icon: "user",
                value: fullname,
                onChange: (v) => {
                  setFullname(v);
                  clearError("fullname");
                },
                placeholder: "Jane Doe",
                error: errors.fullname,
                autoCapitalize: "words",
              })}
              {field({
                key: "email",
                label: "Email address",
                icon: "mail",
                value: email,
                onChange: (v) => {
                  setEmail(v);
                  clearError("email");
                },
                placeholder: "jane.doe@example.com",
                error: errors.email,
                keyboardType: "email-address",
                autoCapitalize: "none",
              })}
            </Section>

            <Section title="Documents" hint="Both documents are required.">
              {fileCard({
                key: "cv",
                label: "CV",
                file: cv,
                error: errors.cv,
                onClear: () => setCv(null),
              })}
              {fileCard({
                key: "coverLetter",
                label: "Cover letter",
                file: coverLetter,
                error: errors.coverLetter,
                onClear: () => setCoverLetter(null),
              })}
            </Section>

            <Section title="Message to the employer" hint="Optional, but a short note helps you stand out.">
              {field({
                key: "description",
                label: "Your message",
                icon: "edit-3",
                value: description,
                onChange: setDescription,
                placeholder: "Tell them why you are a good fit for this role",
                multiline: true,
              })}
            </Section>
          </ScrollView>

          {/* Sticky submit bar */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <FormError message={formError} />
            <PrimaryButton
              label="Send application"
              onPress={submit}
              loading={apply.isPending}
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

    /* header */
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    headerTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 19, color: t.text },

    scrollContent: { padding: 20, paddingBottom: 28, gap: 22 },

    /* job summary */
    jobCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      padding: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: "rgba(255,133,0,0.3)",
      backgroundColor: t.orangeSoft,
    },
    jobThumb: { width: 60, height: 60, borderRadius: 16 },
    jobThumbFallback: {
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
    },
    jobLabel: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 10.5,
      letterSpacing: 0.8,
      color: t.accentText,
    },
    jobTitle: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    chip: {
      alignSelf: "flex-start",
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 8,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
      backgroundColor: t.card,
    },
    chipText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11, color: t.accentText },

    /* sections */
    section: {
      padding: 16,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    sectionTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 16, color: t.text },
    sectionHint: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12.5,
      color: t.muted,
    },
    sectionBody: { marginTop: 16, gap: 16 },

    /* inputs */
    fieldLabel: {
      marginBottom: 8,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 12.5,
      color: t.textSoft,
    },
    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      minHeight: 52,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.fill,
    },
    inputWrapMulti: { alignItems: "flex-start", minHeight: 120 },
    inputFocused: { borderColor: ORANGE },
    inputError: { borderColor: t.red },
    input: {
      flex: 1,
      paddingVertical: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14.5,
      color: t.text,
    },
    inputMulti: { minHeight: 96, textAlignVertical: "top" },
    errorText: {
      marginTop: 6,
      marginLeft: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.red,
    },

    /* documents */
    dropzone: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(255,133,0,0.45)",
      backgroundColor: t.fill,
    },
    dropzoneError: { borderColor: t.red },
    dropIcon: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    dropTitle: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    dropHint: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    fileCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.fill,
    },
    fileIconSolid: {
      width: 42,
      height: 42,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: ORANGE,
    },
    fileName: { fontFamily: "PlusJakartaSans-Bold", fontSize: 14, color: t.text },
    fileMeta: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    fileAction: { paddingHorizontal: 4 },
    fileActionText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12.5, color: ORANGE },

    /* footer */
    footer: {
      gap: 10,
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
      backgroundColor: t.bg,
    },
  });