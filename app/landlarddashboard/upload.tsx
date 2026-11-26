import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Chip,
  FieldLabel,
  KycFooter,
  KycScreen,
  ORANGE,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import { useLandlordVerification } from "../../lib/api/queries/landlord";
import { guardUpload } from "../../lib/upload-gate";
import {
  amenityLabels,
  availabilityLabel,
  propertyTypeLabel,
} from "../../lib/api/landlord";
import {
  useProperty,
  useUpdateProperty,
  useUploadProperty,
} from "../../lib/api/queries/property";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'
import { allImages, allVideos } from "../../lib/image";

const TOTAL_STEPS = 4;
const MAX_PHOTOS = 5; // the server accepts 1 to 5 images
const MIN_PHOTO_SLOTS = 5;
const MAX_VIDEO_MB = 5; // the biggest video a landlord can upload
const SCREEN_PADDING = 20; // matches the shared screen layout
const TILE_GAP = 10;

const PROPERTY_TYPES = ["Apartment", "Duplex", "Studio", "Bungalow", "Terrace", "Self-contain", "Serviced", "Shop"];
const AVAILABILITY = ["Available now", "Not available"];
const AMENITIES = [
  "24/7 Power",
  "Water",
  "Pool",
  "Gym",
  "Parking",
  "CCTV",
  "Furnished",
  "BQ",
  "Elevator",
  "Serviced",
  "WiFi",
  "Security",
  "Playground",
  "Clubhouse",
  "Laundry",
  "Garden",
  "Balcony",
  "Fireplace",
  "Storage",
  "Pet friendly",
];

const STEP_TITLES = [
  "Basic details",
  "Location & pricing",
  "Gallery & amenities",
  "Review & publish",
];

const STEP_SUBTITLES = [
  "Start with the basics so renters can find your property.",
  "Where is it, and how much is the rent?",
  "Add photos, an optional video and the amenities renters care about.",
  "Check everything before your listing goes live.",
];

interface FormState {
  title: string;
  propertyType: string;
  beds: string;
  baths: string;
  area: string;
  description: string;
  state: string;
  city: string;
  street: string;
  rent: string;
  availability: string;
}

const INITIAL_FORM: FormState = {
  title: "",
  propertyType: "",
  beds: "",
  baths: "",
  area: "",
  description: "",
  state: "",
  city: "",
  street: "",
  rent: "",
  availability: "",
};

const formatNumber = (value: string) =>
  value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** The video the landlord picked (a file on the phone) or the one already saved (a web link) */
interface PickedVideo {
  uri: string;
  name?: string;
  mimeType?: string;
  durationMs?: number | null;
  sizeBytes?: number;
}

const isWebLink = (uri: string) => /^https?:\/\//i.test(uri);

/** 62000 -> "1:02" */
const formatDuration = (ms?: number | null) => {
  if (!ms || ms <= 0) return "";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** 12582912 -> "12.0 MB" */
const formatSize = (bytes?: number) =>
  bytes && bytes > 0 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : "";

/** One line of the review card. Tapping it jumps back to the step where it can be changed. */
const SummaryRow = ({
  label,
  value,
  onPress,
  last,
}: {
  label: string;
  value: string;
  onPress: () => void;
  last?: boolean;
}) => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  return (
  <Pressable onPress={onPress} style={[styles.row, last && { borderBottomWidth: 0 }]}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue} numberOfLines={3}>
      {value}
    </Text>
    <Feather name="chevron-right" size={18} color={t.w(0.62)} />
  </Pressable>
)
};

const UploadProperty = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { width } = useWindowDimensions();
  const tileSize = (width - SCREEN_PADDING * 2 - TILE_GAP * 2) / 3;

  // Opened with ?id=... from My listings -> edit that property
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  // Full record from getSingleProperty (type, beds, baths, area, description, amenities...)
  const { data: existing, isFetching: loadingExisting } = useProperty(id);

  // New listings need an approved landlord KYC
  const { status: kycStatus } = useLandlordVerification();
  const blocked = !isEdit && kycStatus !== "verified";
  useEffect(() => {
    if (!blocked || kycStatus === "loading") return;
    guardUpload(kycStatus, () => {});
    router.back();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocked, kycStatus]);

  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [photos, setPhotos] = useState<string[]>([]);
  const [video, setVideo] = useState<PickedVideo | null>(null);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);

  // Your app pop-up, used for every message on this screen
  const { show: showDialog, close: closeDialog, dialog } = useAppDialog();
  const uploadMutation = useUploadProperty();
  const updateMutation = useUpdateProperty();
  const submitting = uploadMutation.isPending || updateMutation.isPending;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Edit mode: fill the form once with the property's saved details. Waits for
  // the fresh copy from the server so old cached values are never used.
  const isFocused = useIsFocused();
  const prefilledFor = useRef<string | null>(null); // which property the form was filled for
  useEffect(() => {
    if (!isFocused || !isEdit || !existing || loadingExisting) return;
    if (prefilledFor.current === id) return;
    prefilledFor.current = id ?? null;
    setForm((prev) => ({
      ...prev,
      title: existing.title ?? "",
      propertyType: propertyTypeLabel(existing.propertyType),
      beds: existing.beds != null ? String(existing.beds) : "",
      baths: existing.baths != null ? String(existing.baths) : "",
      // the server may return "120 sqm": keep only the number
      area: String(existing.area ?? "").replace(/\D/g, ""),
      description: existing.description ?? "",
      state: existing.state ?? "",
      city: existing.city ?? "",
      street: existing.streetAddress ?? "",
      rent: formatNumber(String(existing.rent ?? "")),
      availability: availabilityLabel(existing.status ?? existing.availability),
    }));
    setPhotos(allImages(existing.gallery));
    const savedVideo = allVideos(existing.video)[0];
    if (savedVideo) setVideo({ uri: savedVideo });
    setAmenities(amenityLabels(existing.amenities));
  }, [isFocused, isEdit, id, existing, loadingExisting]);

  /**
   * Put the whole page back to how it is when first opened.
   * This screen is a tab, so it stays alive after you leave it: without this the old
   * photos, video and text would still be there next time.
   */
  const resetForm = () => {
    setStep(1);
    setForm(INITIAL_FORM);
    setPhotos([]);
    setVideo(null);
    setAmenities([]);
    setConfirmed(false);
    prefilledFor.current = null;
    uploadMutation.reset();
    updateMutation.reset();
  };

  // Clear everything whenever the landlord leaves this page (after publishing,
  // after "Discard", or just going back), so the next visit starts fresh.
  useEffect(() => {
    if (isFocused) return;
    resetForm();
    closeDialog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused]);

  const shown = (v: string) => v.trim() || (isEdit ? "Unchanged" : "—");

  const isStepValid = () => {
    switch (step) {
      case 1:
        return isEdit
          ? !!form.title.trim()
          : !!(
              form.title.trim() &&
              form.propertyType &&
              form.beds &&
              form.baths &&
              Number(form.area) > 0 &&
              form.description.trim()
            );
      case 2:
        return !!(
          form.state.trim() &&
          form.city.trim() &&
          form.street.trim() &&
          form.rent &&
          (isEdit || form.availability)
        );
      case 3:
        // the server needs 1-5 photos and at least one amenity on a new listing
        return isEdit ? true : photos.length > 0 && amenities.length > 0;
      case 4:
        return confirmed;
      default:
        return true;
    }
  };

  /* ----- Photos ----- */

  const pickPhotos = async () => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.8,
      });

      if (result.canceled) return;

      setPhotos((prev) =>
        [...prev, ...result.assets.map((a) => a.uri)]
          .filter((uri, i, arr) => arr.indexOf(uri) === i)
          .slice(0, MAX_PHOTOS),
      );
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open photos",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  const removePhoto = (index: number) =>
    setPhotos((prev) => prev.filter((_, i) => i !== index));

  /* ----- Video (optional, one per listing) ----- */

  const pickVideo = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsMultipleSelection: false,
        // iPhone only: makes the video smaller before it is uploaded
        videoExportPreset: ImagePicker.VideoExportPreset.MediumQuality,
      });

      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];

      if (asset.fileSize && asset.fileSize > MAX_VIDEO_MB * 1024 * 1024) {
        showDialog({
          variant: "warning",
          title: "Video is too large",
          message: `Your video is ${(asset.fileSize / (1024 * 1024)).toFixed(1)}MB. Please choose a video that is not more than ${MAX_VIDEO_MB}MB.`,
          primaryLabel: "Choose another",
          // wait for the pop-up to fade out, or the picker may not open on iPhone
          onPrimary: () => {
            setTimeout(pickVideo, 350);
          },
          secondaryLabel: "Cancel",
        });
        return;
      }

      setVideo({
        uri: asset.uri,
        name: asset.fileName ?? undefined,
        mimeType: asset.mimeType,
        durationMs: asset.duration,
        sizeBytes: asset.fileSize,
      });
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open videos",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  const removeVideo = () => setVideo(null);

  const toggleAmenity = (name: string) =>
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name],
    );

  /* ----- Navigation ----- */

  const handleBack = () => {
    if (submitting) return;
    if (step > 1) setStep((s) => s - 1);
    else router.back();
  };

  const handleClose = () => {
    if (submitting) return;
    showDialog({
      variant: "warning",
      title: "Discard listing?",
      message: "Your progress will be lost.",
      primaryLabel: "Discard",
      primaryDestructive: true,
      onPrimary: () => {
        resetForm();
        router.back();
      },
      secondaryLabel: "Keep editing",
    });
  };

  const handlePublish = async () => {
    if (submitting) return;
    // photos already on the server are web links; only new ones are uploaded
    const newPhotos = photos
      .filter((p) => !/^https?:\/\//i.test(p))
      .map((uri) => ({ uri }));
    // a video already on the server is a web link; only a newly picked one is uploaded
    const newVideo =
      video && !isWebLink(video.uri)
        ? { uri: video.uri, name: video.name, mimeType: video.mimeType }
        : undefined;
    try {
      if (isEdit && id) {
        await updateMutation.mutateAsync({
          id,
          input: {
            title: form.title,
            propertyType: form.propertyType || undefined,
            beds: form.beds ? Number(form.beds) : undefined,
            baths: form.baths ? Number(form.baths) : undefined,
            area: form.area ? Number(form.area) : undefined,
            description: form.description || undefined,
            state: form.state,
            city: form.city,
            streetAddress: form.street,
            rent: form.rent,
            availability: form.availability || undefined,
            amenities: amenities.length ? amenities : undefined,
            gallery: newPhotos.length ? newPhotos : undefined,
            video: newVideo,
          },
        });
        showDialog({
          variant: "success",
          title: "Listing updated",
          message: "Your changes have been saved.",
          primaryLabel: "Done",
          onPrimary: () => {
            resetForm();
            router.back();
          },
        });
      } else {
        await uploadMutation.mutateAsync({
          title: form.title,
          propertyType: form.propertyType,
          beds: Number(form.beds),
          baths: Number(form.baths),
          area: Number(form.area),
          description: form.description,
          state: form.state,
          city: form.city,
          streetAddress: form.street,
          rent: form.rent,
          availability: form.availability,
          amenities,
          gallery: newPhotos,
          video: newVideo,
        });
        showDialog({
          variant: "success",
          title: "Listing published",
          message: "Your property is now live on Ridify.",
          primaryLabel: "Done",
          onPrimary: () => {
            resetForm();
            router.back();
          },
        });
      }
    } catch (e) {
      showDialog({
        variant: "error",
        title: isEdit ? "Update failed" : "Upload failed",
        message: getErrorMessage(e),
        primaryLabel: "Try again",
      });
    }
  };

  const handleContinue = () => {
    if (!isStepValid()) return;
    if (step < TOTAL_STEPS) setStep((s) => s + 1);
    else handlePublish();
  };

  // While we check (or are sending them back) show nothing of the form
  if (blocked) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.bg }}>
        <ActivityIndicator color={ORANGE} />
      </View>
    );
  }

  const photoSlots = Math.min(MAX_PHOTOS, Math.max(MIN_PHOTO_SLOTS, photos.length + 1));

  const location = [form.street, form.city, form.state]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(", ");

  return (
    <>
    <KycScreen
      heading={isEdit ? "Edit property" : "Upload property"}
      step={step}
      title={STEP_TITLES[step - 1]}
      subtitle={STEP_SUBTITLES[step - 1]}
      onBack={handleBack}
      headerRight={
        <Pressable style={styles.closeButton} onPress={handleClose} accessibilityLabel="Close">
          <Feather name="x" size={20} color={t.text} />
        </Pressable>
      }
      footer={
        <KycFooter
          onBack={step > 1 ? handleBack : undefined}
          nextLabel={step === TOTAL_STEPS ? (isEdit ? "Save changes" : "Publish") : "Continue"}
          disabled={!isStepValid()}
          loading={submitting}
          onNext={handleContinue}
        />
      }
    >
      {/* STEP 1: Basic details */}
      {step === 1 && (
        <>
          <TextField
            label="Title"
            required
            value={form.title}
            onChangeText={(v) => set("title", v)}
            placeholder="Modern 3-Bedroom Apartment"
            autoCapitalize="words"
          />
          <SelectField
            label="Property type"
            required
            value={form.propertyType}
            placeholder="Apartment · Duplex · Studio"
            options={PROPERTY_TYPES}
            onSelect={(v) => set("propertyType", v)}
          />
          <View style={styles.threeCol}>
            <View style={styles.col}>
              <TextField
                label="Beds"
                required
                value={form.beds}
                onChangeText={(v) => set("beds", v.replace(/\D/g, ""))}
                keyboardType="number-pad"
                placeholder="3"
                maxLength={2}
              />
            </View>
            <View style={styles.col}>
              <TextField
                label="Baths"
                required
                value={form.baths}
                onChangeText={(v) => set("baths", v.replace(/\D/g, ""))}
                keyboardType="number-pad"
                placeholder="3"
                maxLength={2}
              />
            </View>
            <View style={styles.col}>
              <TextField
                label="Area (m²)"
                required
                value={form.area}
                onChangeText={(v) => set("area", v.replace(/\D/g, ""))}
                keyboardType="number-pad"
                placeholder="120"
                maxLength={6}
              />
            </View>
          </View>
          <TextField
            label="Description"
            required={!isEdit}
            value={form.description}
            onChangeText={(v) => set("description", v)}
            placeholder="Tell renters what makes this home special…"
            multiline
            textAlignVertical="top"
            style={styles.textArea}
          />
        </>
      )}

      {/* STEP 2: Location & pricing */}
      {step === 2 && (
        <>
          <TextField
            label="State"
            required
            value={form.state}
            onChangeText={(v) => set("state", v)}
            placeholder="Lagos"
            autoCapitalize="words"
          />
          <TextField
            label="City / Area"
            required
            value={form.city}
            onChangeText={(v) => set("city", v)}
            placeholder="Lekki Phase 1"
            autoCapitalize="words"
          />
          <TextField
            label="Street address"
            required
            value={form.street}
            onChangeText={(v) => set("street", v)}
            placeholder="20 Ikate Road"
            autoCapitalize="words"
          />
          <TextField
            label="Rent (₦ / year)"
            required
            value={form.rent}
            onChangeText={(v) => set("rent", formatNumber(v))}
            keyboardType="number-pad"
            placeholder="4,500,000"
          />
          <SelectField
            label="Availability"
            required
            value={form.availability}
            placeholder="Select availability"
            options={AVAILABILITY}
            onSelect={(v) => set("availability", v)}
          />
        </>
      )}

      {/* STEP 3: Gallery & amenities */}
      {step === 3 && (
        <>
          <FieldLabel label="Photos" required right={`${photos.length}/${MAX_PHOTOS}`} />
          <View style={styles.photoGrid}>
            {Array.from({ length: photoSlots }).map((_, i) => {
              const uri = photos[i];
              const tile = { width: tileSize, height: tileSize };

              if (uri) {
                return (
                  <View key={uri} style={[styles.photoTile, tile]}>
                    <Image source={{ uri }} style={styles.photoImage} contentFit="cover" />
                    {i === 0 && (
                      <View style={styles.coverBadge}>
                        <Text style={styles.coverBadgeText}>Cover</Text>
                      </View>
                    )}
                    <Pressable
                      style={styles.removeButton}
                      onPress={() => removePhoto(i)}
                      hitSlop={8}
                    >
                      <Feather name="x" size={12} color="#FFFFFF" />
                    </Pressable>
                  </View>
                );
              }

              return (
                <Pressable
                  key={`empty-${i}`}
                  style={[styles.photoTile, styles.photoEmpty, tile]}
                  onPress={pickPhotos}
                >
                  <Feather
                    name={i === 0 ? "camera" : "plus"}
                    size={i === 0 ? 22 : 20}
                    color={i === 0 ? ORANGE : t.text}
                  />
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.photoHint}>
            Add up to {MAX_PHOTOS} photos. The first photo becomes the cover.
          </Text>

          <View style={{ marginTop: 26 }}>
            <FieldLabel label="Video" right={`Optional · max ${MAX_VIDEO_MB}MB`} />
            {video ? (
              <View style={styles.videoCard}>
                <View style={styles.videoThumb}>
                  <Feather name="play" size={22} color="#FFFFFF" />
                </View>
                <View style={styles.videoInfo}>
                  <Text style={styles.videoName} numberOfLines={1}>
                    {isWebLink(video.uri) ? "Current video" : video.name || "Selected video"}
                  </Text>
                  <Text style={styles.videoMeta} numberOfLines={1}>
                    {isWebLink(video.uri)
                      ? "Already on your listing"
                      : [formatDuration(video.durationMs), formatSize(video.sizeBytes)]
                          .filter(Boolean)
                          .join(" · ") || "Ready to upload"}
                  </Text>
                  <Pressable onPress={pickVideo} hitSlop={8} style={styles.videoAction}>
                    <Feather name="refresh-cw" size={12} color={ORANGE} />
                    <Text style={styles.videoActionText}>
                      {isWebLink(video.uri) ? "Replace video" : "Change video"}
                    </Text>
                  </Pressable>
                </View>
                {/* a video that is already saved can only be replaced, not removed */}
                {!isWebLink(video.uri) && (
                  <Pressable
                    style={styles.videoRemove}
                    onPress={removeVideo}
                    hitSlop={8}
                    accessibilityLabel="Remove video"
                  >
                    <Feather name="x" size={14} color="#FFFFFF" />
                  </Pressable>
                )}
              </View>
            ) : (
              <Pressable style={styles.videoEmpty} onPress={pickVideo}>
                <Feather name="video" size={20} color={ORANGE} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.videoName}>Add a video</Text>
                  <Text style={styles.videoMeta}>
                    One short video, not more than {MAX_VIDEO_MB}MB
                  </Text>
                </View>
              </Pressable>
            )}
          </View>

          <View style={{ marginTop: 26 }}>
            <FieldLabel label="Amenities" required={!isEdit} right="Select at least one" />
            <View style={styles.chipsWrap}>
              {AMENITIES.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  selected={amenities.includes(name)}
                  onPress={() => toggleAmenity(name)}
                />
              ))}
            </View>
          </View>
        </>
      )}

      {/* STEP 4: Review & publish */}
      {step === 4 && (
        <>
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Feather name="home" size={20} color={ORANGE} />
              <Text style={styles.cardTitle}>Ready to publish</Text>
            </View>
            <SummaryRow label="Title" value={form.title} onPress={() => setStep(1)} />
            <SummaryRow label="Type" value={shown(form.propertyType)} onPress={() => setStep(1)} />
            <SummaryRow
              label="Size"
              value={
                [
                  form.beds && `${form.beds} bed`,
                  form.baths && `${form.baths} bath`,
                  form.area && `${formatNumber(form.area)} m²`,
                ]
                  .filter(Boolean)
                  .join(" · ") || shown("")
              }
              onPress={() => setStep(1)}
            />
            <SummaryRow label="Location" value={location} onPress={() => setStep(2)} />
            <SummaryRow label="Rent" value={`₦${form.rent} / year`} onPress={() => setStep(2)} />
            <SummaryRow label="Available" value={shown(form.availability)} onPress={() => setStep(2)} />
            <SummaryRow
              label="Photos"
              value={`${photos.length} added`}
              onPress={() => setStep(3)}
            />
            <SummaryRow
              label="Video"
              value={
                video
                  ? isWebLink(video.uri)
                    ? "Current video kept"
                    : "1 added"
                  : "None"
              }
              onPress={() => setStep(3)}
            />
            <SummaryRow
              label="Amenities"
              value={amenities.length ? amenities.join(", ") : isEdit ? "Unchanged" : "None selected"}
              onPress={() => setStep(3)}
              last
            />
          </View>

          <Pressable
            style={styles.consent}
            onPress={() => setConfirmed((c) => !c)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: confirmed }}
          >
            <View style={[styles.box, confirmed && styles.boxOn]}>
              {confirmed && <Feather name="check" size={16} color="#FFFFFF" />}
            </View>
            <Text style={styles.consentText}>
              I confirm this listing follows Ridify&apos;s{" "}
              <Text style={styles.consentLink}>community guidelines</Text>.
            </Text>
          </Pressable>
        </>
      )}
    </KycScreen>

    {dialog}
    </>
  );
};

export default UploadProperty;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  closeButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: t.w(0.1),
    alignItems: "center",
    justifyContent: "center",
  },

  threeCol: { flexDirection: "row", gap: 10 },
  col: { flex: 1 },
  textArea: { minHeight: 110, paddingTop: 14 },

  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: TILE_GAP },
  photoTile: { borderRadius: 18, overflow: "hidden" },
  photoEmpty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: t.w(0.35),
  },
  photoImage: { width: "100%", height: "100%" },
  coverBadge: {
    position: "absolute",
    left: 8,
    bottom: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: ORANGE,
  },
  coverBadgeText: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 10,
    color: "#FFFFFF",
  },
  removeButton: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,16,30,0.75)",
  },
  photoHint: {
    marginTop: 12,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 10 },

  videoEmpty: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: t.w(0.35),
    backgroundColor: t.card,
  },
  videoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.w(0.12),
    backgroundColor: t.card,
  },
  videoThumb: {
    width: 68,
    height: 68,
    borderRadius: 14,
    backgroundColor: "#0B1220",
    alignItems: "center",
    justifyContent: "center",
  },
  videoInfo: { flex: 1, gap: 2 },
  videoName: { fontFamily: "PlusJakartaSans-Bold", fontSize: 13.5, color: t.text },
  videoMeta: { fontFamily: "PlusJakartaSans-Regular", fontSize: 12, color: t.w(0.62) },
  videoAction: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  videoActionText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12.5, color: ORANGE },
  videoRemove: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,16,30,0.75)",
  },

  card: {
    backgroundColor: t.w(0.04),
    borderRadius: 24,
    borderWidth: 1,
    borderColor: t.w(0.12),
    overflow: "hidden",
    marginBottom: 18,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: t.card,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.08),
  },
  cardTitle: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  rowLabel: {
    width: "28%",
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },
  rowValue: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 13,
    lineHeight: 19,
    color: t.text,
    paddingRight: 10,
  },

  consent: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingHorizontal: 4,
  },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: t.w(0.4),
    backgroundColor: t.w(0.05),
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  boxOn: { backgroundColor: ORANGE, borderColor: ORANGE },
  consentText: {
    flex: 1,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 13,
    lineHeight: 20,
    color: t.w(0.62),
  },
  consentLink: { fontFamily: "PlusJakartaSans-Bold", color: t.accentText },
});