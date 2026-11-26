import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  Chip,
  FieldLabel,
  KycFooter,
  KycScreen,
  ORANGE,
  TextField,
} from "../../components/artisan/kyc-ui";
import { useListings } from "../context/listingscontext";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const MIN_TITLE_LENGTH = 3;

interface Category {
  id: string;
  label: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  color: string;
}

// real trade icons, each with its own colour (same as the Jobs page)
const CATEGORIES: Category[] = [
  { id: "electrical", label: "Electrical", icon: "flash", color: "#FBBF24" },
  { id: "plumbing", label: "Plumbing", icon: "pipe-wrench", color: "#60A5FA" },
  { id: "painting", label: "Painting", icon: "format-paint", color: "#F472B6" },
  { id: "hvac", label: "HVAC", icon: "air-conditioner", color: "#22D3EE" },
  { id: "carpentry", label: "Carpentry", icon: "hammer", color: "#FB923C" },
  { id: "cleaning", label: "Cleaning", icon: "broom", color: "#34D399" },
  { id: "culinary", label: "Culinary", icon: "chef-hat", color: "#F87171" },
  { id: "security", label: "Security", icon: "shield-check", color: "#A78BFA" },
];

type Engagement = "gig" | "contract" | "part-time" | "full-time";

const ENGAGEMENTS: { id: Engagement; label: string }[] = [
  { id: "gig", label: "Gig" },
  { id: "contract", label: "Contract" },
  { id: "part-time", label: "Part-time" },
  { id: "full-time", label: "Full-time" },
];

const PostDetails = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  // Params passed from step 1
  const params = useLocalSearchParams<{
    postingAs?: string;
    clientName?: string;
    listingType?: string;
    editId?: string;
  }>();
  const isVacancy = params.listingType === "vacancy";

  const { getListing } = useListings();
  const editing = params.editId ? getListing(params.editId) : undefined;
  const isEditing = !!editing;

  const [title, setTitle] = useState(editing?.title ?? "");
  const [category, setCategory] = useState<string | null>(editing?.category ?? null);
  const [engagement, setEngagement] = useState<Engagement>(
    (editing?.engagement as Engagement) ?? "gig",
  );
  const [description, setDescription] = useState(editing?.description ?? "");
  const [aboutJob, setAboutJob] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");

  const titleValid = title.trim().length >= MIN_TITLE_LENGTH;
  // an artisan's own new service is sent to the server, which needs a description
  // a new hiring vacancy is sent to the server too (/api/v1/job/postJob)
  const isNewVacancy = isVacancy && !isEditing;
  const needsDescription =
    (params.postingAs === "artisan" && !isEditing) || isNewVacancy;
  const descriptionValid = !needsDescription || description.trim().length > 0;
  const vacancyValid =
    !isNewVacancy ||
    (aboutJob.trim().length > 0 &&
      qualification.trim().length > 0 &&
      experience.trim().length > 0);
  const canContinue = titleValid && !!category && descriptionValid && vacancyValid;

  const helperMessage = !titleValid
    ? `Add a title (at least ${MIN_TITLE_LENGTH} letters) to continue`
    : !category
      ? "Pick a category to continue"
      : !descriptionValid
                ? "Add a description to continue"
        : !vacancyValid
          ? "Fill in about the job, qualification and experience to continue"
          : null;

  const handleContinue = () => {
    if (!canContinue) return;
    router.push({
      pathname: "/jobs/postpricing",
      params: {
        postingAs: params.postingAs ?? "",
        clientName: params.clientName ?? "",
        listingType: params.listingType ?? "",
        title: title.trim(),
        category: category as string,
        engagement,
        description,
        aboutJob: aboutJob.trim(),
        qualification: qualification.trim(),
        experience: experience.trim(),
        ...(params.editId ? { editId: params.editId } : {}),
      },
    } as Href);
  };

  return (
    <KycScreen
      heading={isEditing ? "Edit listing" : "Post a job or service"}
      backFallback={"/employerdashboard/home" as Href}
      step={2}
      title="Describe the work"
      subtitle={
        isVacancy
          ? "Tell artisans about the role you’re hiring for."
          : "Tell clients what you offer and the kind of work you do."
      }
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Continue"
          disabled={!canContinue}
          onNext={handleContinue}
        />
      }
    >
      <TextField
        label={isVacancy ? "What role are you hiring for?" : "What service do you offer?"}
        required
        value={title}
        onChangeText={setTitle}
        placeholder={isVacancy ? "AC Technician" : "Residential wiring & repairs"}
        returnKeyType="done"
      />

      {/* Category */}
      <FieldLabel label="Category" required />
      <View style={styles.categoryGrid}>
        {CATEGORIES.map((item) => {
          const selected = category === item.id;
          return (
            <Pressable
              key={item.id}
              style={styles.categoryItem}
              onPress={() => setCategory(item.id)}
            >
              <View
                style={[
                  styles.categoryTile,
                  { backgroundColor: `${t.tone(item.color)}1F`, borderColor: `${t.tone(item.color)}33` },
                  selected && styles.categoryTileOn,
                ]}
              >
                <MaterialCommunityIcons name={item.icon} size={26} color={t.tone(item.color)} />
              </View>
              <Text style={[styles.categoryLabel, selected && styles.categoryLabelOn]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Engagement */}
      <View style={{ marginTop: 8 }}>
        <FieldLabel label="Engagement" />
        <View style={styles.engagementRow}>
          {ENGAGEMENTS.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              selected={engagement === item.id}
              onPress={() => setEngagement(item.id)}
            />
          ))}
        </View>
      </View>

      {/* Description */}
      <View style={{ marginTop: 24 }}>
        <TextField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder={
            isVacancy
              ? "Describe the role, requirements and responsibilities…"
              : "Describe your experience, tools and past jobs…"
          }
          multiline
          textAlignVertical="top"
          style={styles.textArea}
        />
      </View>

            {/* Extra details the server needs for a hiring vacancy */}
      {isNewVacancy && (
        <View style={{ marginTop: 24 }}>
          <TextField
            label="About the job"
            required
            value={aboutJob}
            onChangeText={setAboutJob}
            placeholder="We are hiring an electrician for residential and commercial projects in Lagos"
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
            style={styles.textArea}
          />
          <TextField
            label="Experience"
            required
            value={experience}
            onChangeText={setExperience}
            placeholder="3 to 5 years"
            returnKeyType="done"
          />
        </View>
      )}

      {helperMessage && <Text style={styles.helperText}>{helperMessage}</Text>}
    </KycScreen>
  );
};

export default PostDetails;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
  },
  categoryItem: { width: "23%", alignItems: "center", gap: 8 },
  categoryTile: {
    width: 60,
    height: 60,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  categoryTileOn: {
    borderColor: ORANGE,
    backgroundColor: "rgba(255,133,0,0.16)",
  },
  categoryLabel: {
    fontFamily: "PlusJakartaSans-Medium",
    fontSize: 11,
    color: t.w(0.75),
  },
  categoryLabelOn: { fontFamily: "PlusJakartaSans-Bold", color: t.text },

  engagementRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  textArea: { minHeight: 120, paddingTop: 14 },
  helperText: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },
});
