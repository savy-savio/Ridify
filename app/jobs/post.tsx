import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  FieldLabel,
  KycFooter,
  ORANGE,
  TextField,
} from "../../components/artisan/kyc-ui";
import { AuthBackground } from "../../components/auth/auth-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { usePostJob } from "../../lib/api/queries/job";
import type { ApplyJobFile } from "../../lib/api/types";
import { usePostJobGuard } from "../../lib/use-post-job-guard";

const DASHBOARD = "/employerdashboard/home" as Href;
const MY_JOBS = "/jobs/mylistings" as Href;

const PostJob = () => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { show: showDialog, dialog } = useAppDialog();
  const postJob = usePostJob(); // POST /api/v1/job/postJob

  // Only a verified employer can post. Anyone else is sent back with the reason.
  const { status: kycStatus, canPost, showBlocked } = usePostJobGuard();
  useEffect(() => {
    if (kycStatus === "loading" || canPost) return;
    showBlocked();
    if (router.canGoBack()) router.back();
    else router.replace(DASHBOARD);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kycStatus, canPost]);

  const [jobTitle, setJobTitle] = useState("");
  const [aboutJob, setAboutJob] = useState("");
  const [description, setDescription] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [image, setImage] = useState<ApplyJobFile | null>(null); // optional

  const helperMessage = !jobTitle.trim()
    ? "Add a job title to continue"
    : !aboutJob.trim()
      ? "Add a short summary of the role to continue"
      : !description.trim()
        ? "Add the duties and responsibilities to continue"
        : !qualification.trim()
          ? "Add the qualification required to continue"
          : !experience.trim()
            ? "Add the experience required to continue"
            : null;
  const canSubmit = !helperMessage;

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog({
        variant: "warning",
        title: "Permission needed",
        message: "Allow access in your settings to add an image.",
        primaryLabel: "OK",
      });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: false,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setImage({
        uri: a.uri,
        name: a.fileName ?? undefined,
        mimeType: a.mimeType ?? undefined,
      });
    }
  };

  const submit = async () => {
    if (!canSubmit || postJob.isPending) return;
    try {
      const res = await postJob.mutateAsync({
        jobTitle,
        aboutJob,
        description,
        qualification,
        experience,
        image,
      });
      showDialog({
        variant: "success",
        title: "Job posted",
        message: res.message || "Your job is now open for applications.",
        primaryLabel: "View my jobs",
        onPrimary: () => router.replace(MY_JOBS),
      });
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not post job",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  const goBack = () => {
    if (postJob.isPending) return;
    if (router.canGoBack()) router.back();
    else router.replace(DASHBOARD);
  };

  // show nothing while we check (or while a not-verified employer is being sent back)
  if (!canPost) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView style={{ flex: 1 }} edges={["top", "left", "right"]}>
        <View style={styles.header}>
          <Pressable
            onPress={goBack}
            style={styles.backCircle}
            accessibilityLabel="Go back"
          >
            <Feather name="chevron-left" size={22} color={t.text} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Post a job</Text>
            <Text style={styles.headerSub}>
              Tell candidates about the role you’re hiring for
            </Text>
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
              label="Job title"
              required
              value={jobTitle}
              onChangeText={setJobTitle}
              placeholder="Senior Electrician"
              autoCapitalize="words"
              returnKeyType="next"
            />

            <TextField
              label="About the job"
              required
              value={aboutJob}
              onChangeText={setAboutJob}
              placeholder="A short summary of the role, e.g. We are hiring an electrician for residential and commercial projects in Lagos"
              multiline
              textAlignVertical="top"
              style={styles.textAreaSmall}
            />

            <TextField
              label="Job description"
              required
              value={description}
              onChangeText={setDescription}
              placeholder="Duties and responsibilities, e.g. Install, maintain and repair electrical systems, read blueprints, and follow safety standards"
              multiline
              textAlignVertical="top"
              style={styles.textArea}
            />

            <TextField
              label="Qualification"
              required
              value={qualification}
              onChangeText={setQualification}
              placeholder="National Diploma in Electrical Engineering or a trade certificate"
              multiline
              textAlignVertical="top"
              style={styles.textAreaSmall}
            />

            <TextField
              label="Experience"
              required
              value={experience}
              onChangeText={setExperience}
              placeholder="3 to 5 years"
              returnKeyType="done"
            />

            {/* Image: optional, one file */}
            <FieldLabel label="Job image (optional)" />
            {image ? (
              <View style={styles.imageWrap}>
                <Image
                  source={{ uri: image.uri }}
                  style={styles.image}
                  contentFit="contain"
                />
                <Pressable
                  style={styles.removeButton}
                  onPress={() => setImage(null)}
                  hitSlop={8}
                >
                  <Feather name="x" size={14} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.addImage} onPress={pickImage}>
                <Feather name="image" size={24} color={ORANGE} />
                <Text style={styles.addImageText}>Add an image</Text>
              </Pressable>
            )}

            {helperMessage && (
              <Text style={styles.helper}>{helperMessage}</Text>
            )}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
            <KycFooter
              nextLabel="Post job"
              disabled={!canSubmit}
              loading={postJob.isPending}
              onNext={submit}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {dialog}
    </View>
  );
};

export default PostJob;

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
    headerTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 20,
      color: t.text,
    },
    headerSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    content: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 },
    textAreaSmall: { minHeight: 90, paddingTop: 14 },
    textArea: { minHeight: 130, paddingTop: 14 },

    addImage: {
      height: 140,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(255,133,0,0.5)",
      backgroundColor: "rgba(255,133,0,0.08)",
    },
    addImageText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: ORANGE,
    },
    imageWrap: { height: 180, borderRadius: 18, overflow: "hidden" },
    image: { width: "100%", height: "100%" },
    removeButton: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.6)",
    },

    helper: {
      marginTop: 18,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
    footer: {
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: t.w(0.06),
    },
  });
