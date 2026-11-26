import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  FieldLabel,
  KycFooter,
  KycScreen,
  ORANGE,
  } from "../../components/artisan/kyc-ui";
import { useAppDialog } from "../../components/ui/app-dialog";
import {
  CURRENT_USER,
  NewListingInput,
  useListings,
} from "../context/listingscontext";
import { useUserStore } from "../../store/user-store";
import { getErrorMessage } from "../../lib/api/client";
import { useUploadArtisanService } from "../../lib/api/queries/artisan";
import { usePostJob } from "../../lib/api/queries/job";
import { useTheme, useThemedStyles } from '@/hooks/use-app-theme'
import type { AppTheme } from '@/constants/app-theme'

const MAX_PHOTOS = 5; // the server accepts 1 to 5 photos
const GRID_GAP = 10;
const SCREEN_PADDING = 20; // matches the shared screen layout

const CATEGORY_LABELS: Record<string, string> = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  painting: "Painting",
  hvac: "HVAC",
  carpentry: "Carpentry",
  cleaning: "Cleaning",
  culinary: "Culinary",
  security: "Security",
};

const formatNaira = (digits: string) =>
  digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const capitalise = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const SummaryRow = ({
  label,
  value,
  last,
}: {
  label: string;
  value: string;
  last?: boolean;
}) => {
  const styles = useThemedStyles(makeStyles)
  return (
  <View style={[styles.row, last && { borderBottomWidth: 0 }]}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue} numberOfLines={3}>
      {value}
    </Text>
  </View>
)
};

const PostReview = () => {
  const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles)
  const { show: showDialog, dialog } = useAppDialog();
  // Params passed from steps 1 to 3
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
    area?: string;
    city?: string;
    rate?: string;
    rateUnit?: string;
    included?: string;
    editId?: string;
  }>();

  const { width } = useWindowDimensions();
  const tileSize = (width - SCREEN_PADDING * 2 - GRID_GAP * 2) / 3;

  const { addListing, updateListing, getListing } = useListings();
  const uploadService = useUploadArtisanService();
  const postJob = usePostJob();
  const editing = params.editId ? getListing(params.editId) : undefined;
  const isEditing = !!editing;

  const [photos, setPhotos] = useState<string[]>(editing?.photos ?? []);
  
  const [publishing, setPublishing] = useState(false);

  const isVacancy = params.listingType === "vacancy";

  const categoryLabel = params.category
    ? (CATEGORY_LABELS[params.category] ?? params.category)
    : "";
  const rateText = params.rate
    ? `₦${formatNaira(params.rate)}${params.rateUnit ?? ""}`
    : "Rate on request";
  const location = [params.area, params.city].filter(Boolean).join(", ");

  const handleAddPhotos = async () => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog({
        variant: "warning",
        title: "Permission needed",
        message: "Allow photo access in your settings to add photos.",
        primaryLabel: "OK",
      });
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });

    if (!result.canceled) {
      const uris = result.assets.map((asset) => asset.uri);
      setPhotos((prev) => [...prev, ...uris].slice(0, MAX_PHOTOS));
    }
  };

  const handleRemovePhoto = (uri: string) => {
    setPhotos((prev) => prev.filter((p) => p !== uri));
  };

    const handlePublish = async () => {
    if (publishing) return;

    // An artisan posting their own new service goes to the server.
    // A new hiring vacancy goes to the server too (/api/v1/job/postJob).
    // Edits and agent service posts stay on this device for now.
    const sendsToServer =
      params.postingAs === "artisan" && !editing && !isVacancy;
    const sendsJobToServer = isVacancy && !editing;

    if (sendsToServer && photos.length < 1) {
      showDialog({
        variant: "warning",
        title: "Add a photo",
        message: "Add at least one photo of your work to publish.",
        primaryLabel: "OK",
      });
      return;
    }

    setPublishing(true);
    try {
      const data: Omit<NewListingInput, "poster"> = {
        title: params.title ?? "",
        category: params.category ?? "",
        listingType: params.listingType === "vacancy" ? "vacancy" : "service",
        engagement: params.engagement ?? "gig",
        description: params.description ?? "",
        area: params.area ?? "",
        city: params.city ?? "",
        rate: params.rate ?? "",
        rateUnit: params.rateUnit ?? "/job",
        included: (params.included ?? "")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        photos,
        clientName: params.clientName ?? "",
      };
      const role: "Agent" | "Artisan" =
        params.postingAs === "agent" ? "Agent" : "Artisan";

      let savedPhotos = photos;
      if (sendsToServer) {
        const res = await uploadService.mutateAsync({
          service: data.title,
          engagement: data.engagement,
          description: data.description,
          area: data.area,
          cityState: data.city,
          rate: data.rate,
          rateUnit: data.rateUnit,
          whatsIncluded: data.included,
          photos: photos.map((uri) => ({ uri })),
        });
        // show the uploaded (hosted) photos from now on
        if (res.data?.photos?.length) savedPhotos = res.data.photos;
      }

      // a new hiring vacancy: POST /api/v1/job/postJob
            if (sendsJobToServer) {
        const res = await postJob.mutateAsync({
          jobTitle: data.title,
          aboutJob: params.aboutJob ?? "",
          description: data.description,
          qualification: params.qualification ?? "",
          experience: params.experience ?? "",
        });
        // the job now lives on the server (My listings loads it from there),
        // so it is not also saved on this device
        router.replace({
          pathname: "/jobs/[id]",
          params: { id: res.data._id, fromPublish: "1" },
        } as Href);
        return;
      }

      let listingId: string;
      if (editing) {
        updateListing(editing.id, {
          ...data,
          poster: { ...editing.poster, role },
        });
        listingId = editing.id;
      } else {
        const listing = addListing({
          ...data,
          photos: savedPhotos,
          poster: {
            name: useUserStore.getState().profile?.fullName || CURRENT_USER.name,
            role,
            verified: CURRENT_USER.verified,
          },
        });
        listingId = listing.id;
      }

      router.replace({
        pathname: "/jobs/[id]",
        params: { id: listingId, fromPublish: "1" },
      } as Href);
    } catch (e) {
      showDialog({
        variant: "error",
        title: "Could not publish",
        message: getErrorMessage(e),
        primaryLabel: "OK",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <KycScreen
      heading={isEditing ? "Edit listing" : "Post a job or service"}
      backFallback={"/employerdashboard/home" as Href}
      step={4}
      title="Photos & review"
      subtitle={
        isVacancy
          ? "Add photos for your listing and check the details."
          : "Add photos of your work and check the details."
      }
      footer={
        <KycFooter
          onBack={() => {
            if (!publishing) router.back();
          }}
          nextLabel={isEditing ? "Save changes" : "Publish"}
          loading={publishing}
          onNext={handlePublish}
        />
      }
    >
      <FieldLabel
        label={isVacancy ? "Photos for your listing" : "Photos of your work"}
        right={`${photos.length}/${MAX_PHOTOS}`}
      />
      <Text style={styles.photoHint}>
        The first photo is used as the cover. Add up to {MAX_PHOTOS}.
      </Text>

      {/* Photo grid */}
      <View style={styles.photoGrid}>
        {photos.map((uri, index) => (
          <View
            key={uri}
            style={[styles.photoTile, { width: tileSize, height: tileSize }]}
          >
            <Image source={{ uri }} style={styles.photo} contentFit="cover" />

            {index === 0 && (
              <View style={styles.coverBadge}>
                <Text style={styles.coverBadgeText}>Cover</Text>
              </View>
            )}

            <Pressable
              style={styles.removeButton}
              onPress={() => handleRemovePhoto(uri)}
              hitSlop={8}
            >
              <Feather name="x" size={12} color="#FFFFFF" />
            </Pressable>
          </View>
        ))}

        {photos.length < MAX_PHOTOS && (
          <Pressable
            style={[styles.addTile, { width: tileSize, height: tileSize }]}
            onPress={handleAddPhotos}
          >
            <Feather name="camera" size={22} color={ORANGE} />
            <Text style={styles.addTileText}>Add photo</Text>
          </Pressable>
        )}
      </View>

      {/* Summary */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryHead}>
          <Feather name="file-text" size={20} color={ORANGE} />
          <Text style={styles.summaryTitle}>Summary</Text>
        </View>
        <SummaryRow label="Listing" value={params.title ?? ""} />
        <SummaryRow label="Category" value={categoryLabel} />
        <SummaryRow
          label="Type"
          value={isVacancy ? "Hiring (vacancy)" : "Artisan service"}
        />
        <SummaryRow label="Engagement" value={capitalise(params.engagement ?? "gig")} />
        <SummaryRow label="Location" value={location} />
        <SummaryRow label="Rate" value={rateText} last />
      </View>

      {dialog}
    </KycScreen>
  );
};

export default PostReview;

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
  photoHint: {
    marginTop: -2,
    marginBottom: 14,
    fontFamily: "PlusJakartaSans-Regular",
    fontSize: 12,
    color: t.w(0.62),
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
    marginBottom: 26,
  },
  photoTile: { borderRadius: 18, overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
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
  addTile: {
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: t.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: t.w(0.35),
  },
  addTileText: {
    fontFamily: "PlusJakartaSans-SemiBold",
    fontSize: 11,
    color: t.text,
  },

  summaryCard: {
    backgroundColor: t.w(0.04),
    borderRadius: 24,
    borderWidth: 1,
    borderColor: t.w(0.12),
    overflow: "hidden",
  },
  summaryHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: t.card,
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.08),
  },
  summaryTitle: {
    fontFamily: "PlusJakartaSans-Bold",
    fontSize: 15,
    color: t.text,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: t.w(0.07),
  },
  rowLabel: {
    width: "30%",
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
  },
});