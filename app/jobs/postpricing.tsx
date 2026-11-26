import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text } from "react-native";
import {
  KycFooter,
  KycScreen,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import { useListings } from "../context/listingscontext";
import { useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const RATE_UNITS = ["/job", "/hour", "/day", "/week", "/month"];

const formatNaira = (digits: string) =>
  digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const PostPricing = () => {
  const styles = useThemedStyles(makeStyles)
  // Params passed from steps 1 and 2
  const params = useLocalSearchParams<{
    postingAs?: string;
    clientName?: string;
    listingType?: string;
    title?: string;
    category?: string;
    engagement?: string;
    description?: string;
    aboutJob?: string;
    qualification?: string;
    experience?: string;
    editId?: string;
  }>();
  const isVacancy = params.listingType === "vacancy";

  const { getListing } = useListings();
  const editing = params.editId ? getListing(params.editId) : undefined;
  const isEditing = !!editing;

  const [area, setArea] = useState(editing?.area ?? "");
  const [city, setCity] = useState(editing?.city ?? "Lagos");
  const [rate, setRate] = useState(editing?.rate ?? ""); // digits only
  const [rateUnit, setRateUnit] = useState(editing?.rateUnit ?? "/job");
  const [included, setIncluded] = useState(editing?.included.join("\n") ?? "");

  const areaValid = area.trim().length > 0;
  const cityValid = city.trim().length > 0;
  // an artisan's own new service is sent to the server, which needs a rate and what's included
  const sendsToServer = params.postingAs === "artisan" && !isEditing;
  const rateValid = !sendsToServer || Number(rate) > 0;
  const includedValid = !sendsToServer || included.trim().length > 0;
  const canContinue = areaValid && cityValid && rateValid && includedValid;

  const helperMessage = !areaValid
    ? "Add the area / location to continue"
    : !cityValid
      ? "Add the city / state to continue"
      : !rateValid
        ? "Add a rate greater than 0 to continue"
        : !includedValid
          ? "Add at least one thing that's included to continue"
          : null;

  const handleContinue = () => {
    if (!canContinue) return;
    router.push({
      pathname: "/jobs/postreview",
      params: {
        postingAs: params.postingAs ?? "",
        clientName: params.clientName ?? "",
        listingType: params.listingType ?? "",
        title: params.title ?? "",
        category: params.category ?? "",
        engagement: params.engagement ?? "",
        description: params.description ?? "",
        aboutJob: params.aboutJob ?? "",
        qualification: params.qualification ?? "",
        experience: params.experience ?? "",
        area: area.trim(),
        city: city.trim(),
        rate: rate.trim(),
        rateUnit,
        included: included.trim(),
        ...(params.editId ? { editId: params.editId } : {}),
      },
    } as Href);
  };

  return (
    <KycScreen
      heading={isEditing ? "Edit listing" : "Post a job or service"}
      backFallback={"/employerdashboard/home" as Href}
      step={3}
      title="Location & pricing"
      subtitle={
        isVacancy
          ? "Where is the job, and what are you offering to pay?"
          : "Where do you work, and what do you charge?"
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
        label={isVacancy ? "Job location" : "Area you cover"}
        required
        value={area}
        onChangeText={setArea}
        placeholder="Lekki Phase 1"
        autoCapitalize="words"
        returnKeyType="next"
      />
      <TextField
        label="City / State"
        required
        value={city}
        onChangeText={setCity}
        placeholder="Lagos"
        autoCapitalize="words"
        returnKeyType="next"
      />
      <TextField
        label={isVacancy ? "Pay offered (₦)" : "Your rate (₦)"}
        value={formatNaira(rate)}
        onChangeText={(text) => setRate(text.replace(/\D/g, ""))}
        placeholder="15,000"
        keyboardType="number-pad"
        maxLength={11}
      />
      <SelectField
        label="Rate per"
        value={rateUnit}
        placeholder="Select"
        options={RATE_UNITS}
        onSelect={setRateUnit}
      />
      <TextField
        label="What’s included (one per line)"
        value={included}
        onChangeText={setIncluded}
        placeholder={"Free inspection\nOwn tools\n3-month warranty"}
        multiline
        textAlignVertical="top"
        style={styles.textArea}
      />

      {helperMessage && <Text style={styles.helperText}>{helperMessage}</Text>}
    </KycScreen>
  );
};

export default PostPricing;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  textArea: { minHeight: 120, paddingTop: 14 },
  helperText: {
    marginTop: 4,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },
});
