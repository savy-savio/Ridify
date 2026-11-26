import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  AUTH,
  AuthScreen,
  FormError,
  GlassField,
  PrimaryButton,
} from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useApplyJob } from "../../lib/api/queries/job";
import type { ApplyJobFile } from "../../lib/api/types";
import { useUserStore } from "../../store/user-store";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

/**
 * Apply for a job: name, email, optional note, CV and cover letter.
 * Open it with:
 * router.push({ pathname: "/jobs/apply", params: { jobId, title } })
 * (jobId is required, title is only shown at the top)
 */
export default function ApplyForJob() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { jobId, title } = useLocalSearchParams<{
    jobId: string;
    title?: string;
  }>();
  const apply = useApplyJob();
  const { show: showDialog, dialog } = useAppDialog();

  // start with what we already know about the user
  const profile = useUserStore((s) => s.profile);
  const [fullname, setFullname] = useState(profile?.fullName ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [description, setDescription] = useState("");
  const [cv, setCv] = useState<ApplyJobFile | null>(null);
  const [coverLetter, setCoverLetter] = useState<ApplyJobFile | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  const clearError = (key: string) => {
    setFormError("");
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const pickFile = async (
    key: "cv" | "coverLetter",
    set: (f: ApplyJobFile) => void,
  ) => {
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
      set({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType });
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

  const FileBox = ({
    label,
    file,
    error,
    onPress,
    onClear,
  }: {
    label: string;
    file: ApplyJobFile | null;
    error?: string;
    onPress: () => void;
    onClear: () => void;
  }) => (
    <View>
      <Pressable
        style={[styles.fileBox, !!error && styles.fileBoxError]}
        onPress={onPress}
        disabled={apply.isPending}
      >
        <View style={styles.fileIcon}>
          <Feather
            name={file ? "file-text" : "upload"}
            size={18}
            color={AUTH.orange}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.fileLabel}>{label.toUpperCase()}</Text>
          <Text
            style={[styles.fileName, !file && styles.fileHint]}
            numberOfLines={1}
          >
            {file ? file.name || "Selected file" : "Tap to choose a PDF or Word file"}
          </Text>
        </View>
        {file && (
          <Pressable hitSlop={10} onPress={onClear} disabled={apply.isPending}>
            <Feather name="x" size={18} color={t.muted} />
          </Pressable>
        )}
      </Pressable>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );

  return (
    <>
      <AuthScreen
        title="Apply for this job"
        subtitle={title ? `${title}` : "Send your details to the employer."}
        footer={
          <View style={styles.footer}>
            <FormError message={formError} />
            <PrimaryButton
              label="Send application"
              onPress={submit}
              loading={apply.isPending}
            />
          </View>
        }
      >
        <View style={styles.form}>
          <GlassField
            label="Full name"
            value={fullname}
            onChangeText={(v) => {
              setFullname(v);
              clearError("fullname");
            }}
            error={errors.fullname}
            autoCapitalize="words"
            placeholder="Jane Doe"
          />
          <GlassField
            label="Email"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearError("email");
            }}
            error={errors.email}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="jane.doe@example.com"
          />
          <GlassField
            label="Note to the employer (optional)"
            value={description}
            onChangeText={setDescription}
            multiline
            placeholder="Tell them why you are a good fit"
            style={styles.note}
          />

          <FileBox
            label="CV"
            file={cv}
            error={errors.cv}
            onPress={() => pickFile("cv", setCv)}
            onClear={() => setCv(null)}
          />
          <FileBox
            label="Cover letter"
            file={coverLetter}
            error={errors.coverLetter}
            onPress={() => pickFile("coverLetter", setCoverLetter)}
            onClear={() => setCoverLetter(null)}
          />
        </View>
      </AuthScreen>
      {dialog}
    </>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    form: { gap: 14 },
    footer: { gap: 10, paddingTop: 20, paddingBottom: 8 },
    note: { minHeight: 80, textAlignVertical: "top" },
    fileBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
    },
    fileBoxError: { borderColor: t.red },
    fileIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: "rgba(255,133,0,0.14)",
      justifyContent: "center",
      alignItems: "center",
    },
    fileLabel: {
      fontSize: 11,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.muted,
      letterSpacing: 0.6,
    },
    fileName: {
      fontSize: 14,
      fontFamily: "PlusJakartaSans-Medium",
      color: t.text,
      marginTop: 2,
    },
    fileHint: {
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    errorText: {
      fontSize: 12,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.red,
      marginTop: 6,
      marginLeft: 4,
    },
  });