import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Href, Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  FieldLabel,
  KycFooter,
  KycScreen,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { DateField } from "../../components/rental/date-field";
import { ListItemFormSkeleton } from "../../components/rental/rental-skeletons";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  useRental,
  useUpdateRental,
  useUploadRental,
} from "../../lib/api/queries/rental";
import type { PickedFile, RentalListingInput } from "../../lib/api/rental";
import {
  ITEM_CONDITION_OPTIONS,
  PAYMENT_REQUIREMENT_OPTIONS,
  PRICING_DURATION_OPTIONS,
  optionLabels,
  toApiValue,
  toOptionLabel,
} from "../../lib/api/rental";
import { allVideos } from "../../lib/image";
import {
  CATEGORY_LABELS,
  categoryIdFromLabel,
  categoryLabel,
  durationUnit,
  formatNaira,
  keyToDisplay,
  toDateKey,
  todayKey,
} from "../../lib/rental-format";
import { useRentalOwnerInfo } from "../../lib/use-rental-owner";

const ORANGE = AUTH.orange;
const MAX_PHOTOS = 5;
const HEADING = "List an Item";

const num = (v: string) => Number(v.replace(/,/g, "").trim());

/** "35000" -> "35,000" (digits only, thousands separators added as you type) */
const formatMoney = (v: string) =>
  v
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");

const Checkbox = ({
  label,
  checked,
  onPress,
  radio,
}: {
  label: string;
  checked: boolean;
  onPress: () => void;
  /** round "pick one" style instead of a square tick box */
  radio?: boolean;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={styles.checkRow}
      onPress={onPress}
      accessibilityRole={radio ? "radio" : "checkbox"}
      accessibilityState={{ checked }}
    >
      <View
        style={[styles.box, radio && styles.boxRound, checked && styles.boxOn]}
      >
        {checked &&
          (radio ? (
            <View style={styles.radioDot} />
          ) : (
            <Feather name="check" size={14} color="#FFFFFF" />
          ))}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
};

const ReviewLine = ({ label, value }: { label: string; value: string }) => {
  const styles = useThemedStyles(makeStyles);
  if (!value) return null;
  return (
    <View style={styles.reviewLine}>
      <Text style={styles.reviewLabel}>{label}</Text>
      <Text style={styles.reviewValue}>{value}</Text>
    </View>
  );
};

export default function ListItem() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { show: showDialog, dialog } = useAppDialog();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;

  const { kyc, kycLoading, kycError, kycVerified, refetchKyc } =
    useRentalOwnerInfo();
  const existing = useRental(editing ? id : undefined); // GET /api/v1/rental/rental/{id}
  const upload = useUploadRental(); // POST /api/v1/rental/postRental
  const update = useUpdateRental(); // PUT  /api/v1/rental/updateRental/{id}
  const busy = upload.isPending || update.isPending;

  const [step, setStep] = useState(1);

  // Step 1
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [photos, setPhotos] = useState<PickedFile[]>([]);
  const [video, setVideo] = useState<PickedFile | null>(null);
  const [oldPhotos, setOldPhotos] = useState<string[]>([]); // edit mode: the ones already online
  const [oldVideo, setOldVideo] = useState<string | undefined>();

  // Step 2
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("Daily");
  const [deposit, setDeposit] = useState("");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");

  // Step 3
  const [condition, setCondition] = useState("Excellent");
  // the server accepts ONE of: pickup, delivery
  const [handover, setHandover] = useState<"Pickup" | "Delivery">("Pickup");
  const [payment, setPayment] = useState("Payment at pickup");
  const [requirements, setRequirements] = useState("");
  const [terms, setTerms] = useState("");

  // Edit mode: fill the form once with what is saved. Dates that were not changed are not sent again.
  const filled = useRef(false);
  const original = useRef({ from: "", until: "" });
  useEffect(() => {
    const r = existing.data;
    if (!editing || !r || filled.current) return;
    filled.current = true;
    setItemName(r.itemName ?? "");
    setCategory(categoryLabel(r.category));
    setDescription(r.description ?? "");
    setLocation(r.location ?? "");
    setOldPhotos(r.itemPhotos ?? []);
    setOldVideo(allVideos(r.video)[0]); // "video" is a list now ([] = no video)
    setPrice(formatMoney(String(r.rentalPrice ?? "")));
    setDuration(
      toOptionLabel(PRICING_DURATION_OPTIONS, r.pricingDuration) || "Daily",
    );
    setDeposit(formatMoney(String(r.refundableSecurityDeposit ?? "")));
    original.current = {
      from: toDateKey(r.availableFrom),
      until: toDateKey(r.availableUntil),
    };
    setFrom(original.current.from);
    setUntil(original.current.until);
    setCondition(
      toOptionLabel(ITEM_CONDITION_OPTIONS, r.itemCondition) || "Excellent",
    );
    const f = (r.availableFor ?? "").toLowerCase();
    setHandover(f === "delivery" ? "Delivery" : "Pickup");
    setPayment(
      toOptionLabel(PAYMENT_REQUIREMENT_OPTIONS, r.paymentRequirement) ||
        "Payment at pickup",
    );
    setRequirements(r.rentalRequirements ?? "");
    setTerms(r.rentalTerms ?? "");
  }, [existing.data, editing]);

  const handoverLabel = handover;

  /* ------------------------------ Pickers ------------------------------ */
  const pickPhotos = async () => {
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) return;
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.8,
      });
      if (!res.canceled) {
        setPhotos((p) =>
          [
            ...p,
            ...res.assets.map((a) => ({
              uri: a.uri,
              name: a.fileName ?? undefined,
              mimeType: a.mimeType ?? undefined,
            })),
          ].slice(0, MAX_PHOTOS),
        );
      }
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open photos",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  const pickVideo = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsMultipleSelection: false,
      });
      if (!res.canceled && res.assets[0]) {
        const a = res.assets[0];
        setVideo({
          uri: a.uri,
          name: a.fileName ?? undefined,
          mimeType: a.mimeType ?? undefined,
        });
      }
    } catch {
      showDialog({
        variant: "error",
        title: "Could not open videos",
        message: "Please try again.",
        primaryLabel: "OK",
      });
    }
  };

  /* ---------------------------- Validation ---------------------------- */
  const hasPhoto = photos.length > 0 || oldPhotos.length > 0;
  const step1Ok =
    itemName.trim().length >= 2 &&
    !!category &&
    description.trim().length >= 10 &&
    location.trim().length >= 2 &&
    hasPhoto;
  const step2Ok =
    num(price) > 0 && num(deposit) > 0 && !!from && !!until && until >= from;
  const step3Ok = !!condition && !!payment;

  /* ------------------------------ Submit ------------------------------ */
  const submit = async () => {
    if (busy) return;
    const input: RentalListingInput = {
      itemName,
      category: categoryIdFromLabel(category),
      description,
      location,
      rentalPrice: price,
      pricingDurationLabel: duration,
      refundableSecurityDeposit: deposit,
      itemConditionLabel: condition,
      availableForLabel: handoverLabel,
      paymentRequirementLabel: payment,
      rentalRequirements: requirements,
      rentalTerms: terms,
      // new photos replace all the old ones, so only send them when some were picked
      photos: photos.length ? photos : undefined,
      video: video ?? undefined,
    };
    // the server rejects dates in the past: when editing, only send dates that changed
    if (!editing || from !== original.current.from) input.availableFrom = from;
    if (!editing || until !== original.current.until)
      input.availableUntil = until;

    try {
      if (editing) await update.mutateAsync({ id: id!, input });
      else await upload.mutateAsync(input);
      showDialog({
        variant: "success",
        title: editing ? "Listing updated" : "Listing published",
        message: editing
          ? "Your changes are saved."
          : "Your item is now live. Renters have been notified.",
        primaryLabel: "View my rentals",
        onPrimary: () => router.replace("/rentals/mine" as Href),
      });
    } catch (e) {
      showDialog({
        variant: "error",
        title: editing ? "Could not update" : "Could not publish",
        message: /payment requirement/i.test(getErrorMessage(e))
          ? `${getErrorMessage(e)} (the app sent "${toApiValue(PAYMENT_REQUIREMENT_OPTIONS, payment)}")`
          : getErrorMessage(e),
        primaryLabel: "OK",
      });
    }
  };

  const close = () => router.back();
  const closeButton = (
    <Pressable
      onPress={close}
      style={styles.closeBtn}
      accessibilityLabel="Close"
    >
      <Feather name="x" size={20} color={t.text} />
    </Pressable>
  );

  /* ------------------------- Who can list an item ------------------------- */
  const loadingGate = kycLoading || (editing && existing.isLoading);
  let blocked: {
    title: string;
    message: string;
    label: string;
    onPress: () => void;
  } | null = null;
  if (!loadingGate) {
    if (kycError) {
      blocked = {
        title: "Couldn’t check your verification",
        message: "Check your connection and try again.",
        label: "Try again",
        onPress: () => refetchKyc(),
      };
    } else if (!kyc) {
      blocked = {
        title: "Verify your account first",
        message:
          "Only verified rental owners can list items. Submit your owner KYC to get started.",
        label: "Start KYC",
        onPress: () => router.replace("/rental/personal-information" as Href),
      };
    } else if (!kycVerified) {
      blocked = {
        title: "Verification in progress",
        message:
          "Your KYC is still being reviewed. You can list items as soon as it is approved.",
        label: "Go back",
        onPress: close,
      };
    } else if (editing && (existing.isError || !existing.data)) {
      blocked = {
        title: "Couldn’t load this listing",
        message: getErrorMessage(existing.error),
        label: "Go back",
        onPress: close,
      };
    }
  }

  if (loadingGate || blocked) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar
          style={t.statusBar}
          backgroundColor={t.bgTop}
          translucent={false}
        />
        <AuthBackground />
        <SafeAreaView style={styles.gate}>
          {loadingGate ? (
            <ListItemFormSkeleton />
          ) : (
            blocked && (
              <>
                <Text style={styles.gateTitle}>{blocked.title}</Text>
                <Text style={styles.gateText}>{blocked.message}</Text>
                <Pressable style={styles.gateBtn} onPress={blocked.onPress}>
                  <Text style={styles.gateBtnText}>{blocked.label}</Text>
                </Pressable>
                {blocked.label !== "Go back" && (
                  <Pressable onPress={close} style={{ marginTop: 14 }}>
                    <Text style={styles.gateLink}>Cancel</Text>
                  </Pressable>
                )}
              </>
            )
          )}
        </SafeAreaView>
      </View>
    );
  }

  const back = () => (step > 1 ? setStep(step - 1) : close());
  const common = {
    step,
    heading: editing ? "Edit listing" : HEADING,
    backFallback: "/rentaldashboard/home" as Href,
    fixedHeader: true,
    onBack: back,
    headerRight: closeButton,
  };
  const coverUri = photos[0]?.uri ?? oldPhotos[0];
  // what the photo card shows: the new photos, or (edit mode) the ones already online
  const shownUris = photos.length ? photos.map((p) => p.uri) : oldPhotos;
  const isNew = photos.length > 0;
  const makeCover = (i: number) =>
    setPhotos((all) => [all[i], ...all.filter((_, j) => j !== i)]);
  const removePhoto = (i: number) =>
    setPhotos((all) => all.filter((_, j) => j !== i));

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />

      {step === 1 && (
        <KycScreen
          key="s1"
          {...common}
          title="Item details"
          subtitle="Tell renters what you are listing."
          footer={
            <KycFooter
              nextLabel="Continue"
              disabled={!step1Ok}
              onNext={() => setStep(2)}
            />
          }
        >
          <TextField
            label="Item name"
            required
            value={itemName}
            onChangeText={setItemName}
            placeholder="e.g. Toyota Land Cruiser"
            autoCapitalize="words"
            maxLength={80}
          />
          <SelectField
            label="Category"
            required
            value={category}
            placeholder="Select a category"
            options={CATEGORY_LABELS}
            onSelect={setCategory}
          />
          <TextField
            label="Description"
            required
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the item, what is included and anything renters should know"
            multiline
            textAlignVertical="top"
            style={{ minHeight: 96 }}
          />

          <View style={styles.block}>
            <FieldLabel
              label={`Item photos (up to ${MAX_PHOTOS})`}
              required
              right={`${shownUris.length}/${MAX_PHOTOS}`}
            />
            {shownUris.length === 0 ? (
              /* empty: one big, friendly upload card */
              <Pressable
                style={styles.dropzone}
                onPress={pickPhotos}
                accessibilityLabel="Add photos"
              >
                <View style={styles.dropIcon}>
                  <Feather name="image" size={26} color={ORANGE} />
                </View>
                <Text style={styles.dropTitle}>Add item photos</Text>
                <Text style={styles.dropSub}>
                  Clear, well-lit photos get more rentals.{"\n"}Up to{" "}
                  {MAX_PHOTOS} photos. The first is your cover.
                </Text>
                <View style={styles.dropBtn}>
                  <Feather name="upload" size={15} color="#FFFFFF" />
                  <Text style={styles.dropBtnText}>Choose photos</Text>
                </View>
              </Pressable>
            ) : (
              <View style={styles.gallery}>
                {/* cover photo */}
                <View style={styles.cover}>
                  <Image
                    source={{ uri: shownUris[0] }}
                    style={styles.photo}
                    contentFit="cover"
                    transition={150}
                  />
                  <View style={styles.coverBadge}>
                    <Feather name="star" size={11} color="#FFFFFF" />
                    <Text style={styles.coverBadgeText}>Cover photo</Text>
                  </View>
                  {isNew && (
                    <Pressable
                      style={styles.removeBtn}
                      hitSlop={8}
                      onPress={() => removePhoto(0)}
                    >
                      <Feather name="x" size={14} color="#FFFFFF" />
                    </Pressable>
                  )}
                </View>

                {/* the rest + add button */}
                <View style={styles.thumbRow}>
                  {shownUris.slice(1).map((uri, k) => {
                    const i = k + 1;
                    return (
                      <Pressable
                        key={uri}
                        style={styles.thumb}
                        disabled={!isNew}
                        onPress={() => makeCover(i)}
                        accessibilityLabel="Make this the cover photo"
                      >
                        <Image
                          source={{ uri }}
                          style={styles.photo}
                          contentFit="cover"
                        />
                        {isNew && (
                          <Pressable
                            style={styles.thumbRemove}
                            hitSlop={8}
                            onPress={() => removePhoto(i)}
                          >
                            <Feather name="x" size={11} color="#FFFFFF" />
                          </Pressable>
                        )}
                      </Pressable>
                    );
                  })}
                  {(!isNew || photos.length < MAX_PHOTOS) && (
                    <Pressable style={styles.addThumb} onPress={pickPhotos}>
                      <Feather
                        name={isNew ? "plus" : "refresh-cw"}
                        size={18}
                        color={ORANGE}
                      />
                      <Text style={styles.addThumbText}>
                        {isNew ? "Add" : "Replace"}
                      </Text>
                    </Pressable>
                  )}
                </View>

                <Text style={styles.hint}>
                  {isNew
                    ? shownUris.length > 1
                      ? "Tap a photo to make it your cover."
                      : "Add more angles so renters know what to expect."
                    : "Your current photos are kept. Adding new ones replaces all of them."}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.block}>
            <FieldLabel label="Item video (optional)" />
            <Pressable style={styles.videoRow} onPress={pickVideo}>
              <View style={styles.videoIcon}>
                <Feather name="video" size={20} color={ORANGE} />
              </View>
              <Text style={styles.videoText} numberOfLines={1}>
                {video
                  ? video.name || "Video selected"
                  : oldVideo
                    ? "Current video kept · tap to replace"
                    : "Choose a video"}
              </Text>
              {video ? (
                <Pressable onPress={() => setVideo(null)} hitSlop={10}>
                  <Feather name="x" size={18} color={t.muted} />
                </Pressable>
              ) : (
                <Feather name="chevron-right" size={18} color={t.muted} />
              )}
            </Pressable>
          </View>

          <TextField
            label="Location"
            required
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Lekki, Lagos"
            autoCapitalize="words"
          />
        </KycScreen>
      )}

      {step === 2 && (
        <KycScreen
          key="s2"
          {...common}
          title="Pricing and Availability"
          subtitle="Set your price, deposit and the dates the item can be rented."
          footer={
            <KycFooter
              onBack={back}
              nextLabel="Continue"
              disabled={!step2Ok}
              onNext={() => setStep(3)}
            />
          }
        >
          <TextField
            label="Rental price (₦)"
            required
            value={price}
            onChangeText={(v) => setPrice(formatMoney(v))}
            placeholder="e.g. 35,000"
            keyboardType="number-pad"
          />
          <SelectField
            label="Pricing duration"
            required
            value={duration}
            placeholder="Select duration"
            options={optionLabels(PRICING_DURATION_OPTIONS)}
            onSelect={setDuration}
          />
          <TextField
            label="Refundable security deposit (₦)"
            required
            value={deposit}
            onChangeText={(v) => setDeposit(formatMoney(v))}
            placeholder="e.g. 50,000"
            keyboardType="number-pad"
          />
          <DateField
            label="Available from"
            required
            value={from}
            minDate={todayKey()}
            onChange={(k) => {
              setFrom(k);
              if (until && until < k) setUntil("");
            }}
          />
          <DateField
            label="Available until"
            required
            value={until}
            minDate={from || todayKey()}
            onChange={setUntil}
          />
          {!!from && !!until && until < from && (
            <Text style={styles.error}>
              “Available until” must be after “Available from”.
            </Text>
          )}
        </KycScreen>
      )}

      {step === 3 && (
        <KycScreen
          key="s3"
          {...common}
          title="Rental Arrangements"
          subtitle="How renters get the item, and what you expect from them."
          footer={
            <KycFooter
              onBack={back}
              nextLabel="Continue"
              disabled={!step3Ok}
              onNext={() => setStep(4)}
            />
          }
        >
          <SelectField
            label="Item condition"
            required
            value={condition}
            placeholder="Select condition"
            options={optionLabels(ITEM_CONDITION_OPTIONS)}
            onSelect={setCondition}
          />

          <View style={styles.block}>
            <FieldLabel label="Handover" required />
            <Checkbox
              radio
              label="Pickup (renter collects the item)"
              checked={handover === "Pickup"}
              onPress={() => setHandover("Pickup")}
            />
            <Checkbox
              radio
              label="Delivery (you bring it to the renter)"
              checked={handover === "Delivery"}
              onPress={() => setHandover("Delivery")}
            />
          </View>

          <SelectField
            label="Payment requirement"
            required
            value={payment}
            placeholder="Select payment requirement"
            options={optionLabels(PAYMENT_REQUIREMENT_OPTIONS)}
            onSelect={setPayment}
          />
          <TextField
            label="Rental requirements"
            value={requirements}
            onChangeText={setRequirements}
            placeholder="e.g. Valid photo ID at handover"
            multiline
            textAlignVertical="top"
            style={{ minHeight: 80 }}
          />
          <TextField
            label="Rental terms"
            value={terms}
            onChangeText={setTerms}
            placeholder="e.g. Return in the same condition. Late returns are charged per extra day."
            multiline
            textAlignVertical="top"
            style={{ minHeight: 80 }}
          />
        </KycScreen>
      )}

      {step === 4 && (
        <KycScreen
          key="s4"
          {...common}
          title="Review & Submit"
          subtitle="Check everything before you publish."
          footer={
            <KycFooter
              onBack={back}
              nextLabel={editing ? "Save changes" : "Publish listing"}
              loading={busy}
              onNext={submit}
            />
          }
        >
          {!!coverUri && (
            <Image
              source={{ uri: coverUri }}
              style={styles.reviewCover}
              contentFit="cover"
            />
          )}
          <Text style={styles.reviewName}>{itemName.trim()}</Text>
          <Text style={styles.reviewPrice}>
            {formatNaira(price)}/{durationUnit(duration.toLowerCase())} ·{" "}
            {location.trim()}
          </Text>

          <View style={styles.reviewCard}>
            <ReviewLine label="Category" value={category} />
            <ReviewLine label="Condition" value={condition} />
            <ReviewLine
              label="Available"
              value={`${keyToDisplay(from)} to ${keyToDisplay(until)}`}
            />
            <ReviewLine label="Security deposit" value={formatNaira(deposit)} />
            <ReviewLine label="Handover" value={handoverLabel} />
            <ReviewLine label="Payment" value={payment} />
            <ReviewLine
              label="Photos"
              value={`${photos.length || oldPhotos.length} ${photos.length === 0 && editing ? "(current)" : ""}`.trim()}
            />
            <ReviewLine
              label="Video"
              value={video ? "Added" : oldVideo ? "Current video kept" : ""}
            />
            <ReviewLine label="Requirements" value={requirements.trim()} />
            <ReviewLine label="Terms" value={terms.trim()} />
          </View>

          <View style={styles.note}>
            <Feather name="info" size={16} color={ORANGE} />
            <Text style={styles.noteText}>
              {editing
                ? "Your changes go live as soon as you save."
                : "Your listing goes live as soon as you publish, and renters are notified."}
            </Text>
          </View>
        </KycScreen>
      )}

      {dialog}
    </>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    gate: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 30,
    },
    gateTitle: {
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 20,
      color: t.text,
    },
    gateText: {
      marginTop: 10,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 21,
      color: t.muted,
    },
    gateBtn: {
      marginTop: 24,
      paddingHorizontal: 32,
      height: 52,
      borderRadius: 16,
      backgroundColor: ORANGE,
      alignItems: "center",
      justifyContent: "center",
    },
    gateBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: "#FFFFFF",
    },
    gateLink: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14,
      color: t.accentText,
    },

    closeBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },

    block: { marginBottom: 22 },
    dropzone: {
      alignItems: "center",
      paddingVertical: 26,
      paddingHorizontal: 20,
      borderRadius: 22,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(255,133,0,0.55)",
      backgroundColor: t.orangeSoft,
    },
    dropIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,133,0,0.18)" : "#FFFFFF",
      marginBottom: 12,
    },
    dropTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    dropSub: {
      marginTop: 6,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.muted,
    },
    dropBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 16,
      height: 42,
      paddingHorizontal: 20,
      borderRadius: 21,
      backgroundColor: ORANGE,
    },
    dropBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: "#FFFFFF",
    },
    gallery: { gap: 12 },
    cover: {
      width: "100%",
      aspectRatio: 1.6,
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: t.w(0.1),
    },
    photo: { width: "100%", height: "100%" },
    coverBadge: {
      position: "absolute",
      left: 12,
      bottom: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 12,
      backgroundColor: "rgba(0,29,64,0.78)",
    },
    coverBadgeText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: "#FFFFFF",
    },
    removeBtn: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "rgba(0,29,64,0.78)",
      alignItems: "center",
      justifyContent: "center",
    },
    thumbRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    thumb: {
      width: "23%",
      aspectRatio: 1,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: t.w(0.1),
    },
    thumbRemove: {
      position: "absolute",
      top: 5,
      right: 5,
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: "rgba(0,29,64,0.78)",
      alignItems: "center",
      justifyContent: "center",
    },
    addThumb: {
      width: "23%",
      aspectRatio: 1,
      borderRadius: 14,
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: "rgba(255,133,0,0.55)",
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    addThumbText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 10.5,
      color: ORANGE,
    },
    hint: {
      marginTop: 10,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
    videoRow: {
      minHeight: 56,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.w(0.14),
      backgroundColor: t.card,
    },
    videoIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    videoText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.text,
    },

    checkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 8,
    },
    box: {
      width: 24,
      height: 24,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: t.w(0.4),
      backgroundColor: t.w(0.05),
      alignItems: "center",
      justifyContent: "center",
    },
    boxRound: { borderRadius: 12 },
    radioDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: "#FFFFFF",
    },
    boxOn: { backgroundColor: ORANGE, borderColor: ORANGE },
    checkLabel: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 14,
      color: t.text,
    },

    error: {
      marginTop: -10,
      marginBottom: 14,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.red,
    },

    reviewCover: {
      width: "100%",
      height: 190,
      borderRadius: 22,
      backgroundColor: t.w(0.08),
    },
    reviewName: {
      marginTop: 18,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 22,
      color: t.text,
    },
    reviewPrice: {
      marginTop: 6,
      marginBottom: 18,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 14,
      color: t.muted,
    },
    reviewCard: {
      borderRadius: 22,
      borderWidth: 1,
      borderColor: t.cardBorder,
      backgroundColor: t.card,
      paddingHorizontal: 18,
      paddingVertical: 6,
    },
    reviewLine: {
      flexDirection: "row",
      gap: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: t.w(0.06),
    },
    reviewLabel: {
      width: "34%",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
    reviewValue: {
      flex: 1,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      lineHeight: 19,
      color: t.text,
    },
    note: {
      flexDirection: "row",
      gap: 10,
      alignItems: "flex-start",
      marginTop: 16,
      paddingLeft: 12,
      borderLeftWidth: 3,
      borderLeftColor: ORANGE,
    },
    noteText: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.muted,
    },
  });
