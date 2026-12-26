import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Href, Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { VideoView, useVideoPlayer } from "expo-video";
import React, { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AUTH } from "../../components/auth/auth-ui";
import { VideoSlide } from "../../components/property/media-carousel";
import { RentalDetailsSkeleton } from "../../components/rental/rental-skeletons";
import { useAppDialog } from "../../components/ui/app-dialog";
import { getErrorMessage } from "../../lib/api/client";
import {
  useArchiveRental,
  useDeleteRental,
  useRental,
} from "../../lib/api/queries/rental";
import {
  AVAILABLE_FOR_OPTIONS,
  ITEM_CONDITION_OPTIONS,
  PAYMENT_REQUIREMENT_OPTIONS,
  toOptionLabel,
} from "../../lib/api/rental";
import { allImages, allVideos, playableVideo } from "../../lib/image";
import {
  availabilityOf,
  categoryLabel,
  durationUnit,
  formatDate,
  formatNaira,
  rentalOwnerIdOf,
  rentalOwnerNameOf,
} from "../../lib/rental-format";
import { useMyId, useRentalOwnerInfo } from "../../lib/use-rental-owner";
import {
  useMySavedRentals,
  useRentalSaved,
} from "../../store/rental-saved-store";

const ORANGE = AUTH.orange;
const HERO_HEIGHT = 310;

/** Only real links reach the photo / video components (an empty text would crash the player) */
const usable = (list: string[]) =>
  list.map((u) => u.trim()).filter((u) => /^[a-z][a-z0-9+.-]*:\/\//i.test(u));

interface Slide {
  type: "image" | "video";
  uri: string;
}

/** One video in the full screen viewer, with the normal player controls */
const FullscreenVideo = ({
  uri,
  width,
  height,
  active,
}: {
  uri: string;
  width: number;
  height: number;
  active: boolean;
}) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });
  useEffect(() => {
    if (active) player.play();
    else player.pause();
  }, [active, player]);
  return (
    <View style={{ width, height, backgroundColor: "#000000" }}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls
        allowsFullscreen={false}
      />
    </View>
  );
};

/* ------------------------------ small pieces ------------------------------ */
const Fact = ({
  icon,
  label,
  value,
  wide,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  label: string;
  value: string;
  wide?: boolean;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.fact, wide && styles.factWide]}>
      <View style={styles.factIcon}>
        <Feather name={icon} size={16} color={ORANGE} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
      </View>
    </View>
  );
};

const InfoCard = ({
  icon,
  title,
  children,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  children: string;
}) => {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.infoCard}>
      <View style={styles.infoHead}>
        <View style={styles.factIcon}>
          <Feather name={icon} size={16} color={ORANGE} />
        </View>
        <Text style={styles.infoTitle}>{title}</Text>
      </View>
      <Text style={styles.infoBody}>{children}</Text>
    </View>
  );
};

export default function RentalDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { width, height: screenHeight } = useWindowDimensions();
  const focused = useIsFocused();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { show: showDialog, dialog } = useAppDialog();

  const query = useRental(id); // GET /api/v1/rental/rental/{rentalId}
  const rental = query.data;

  const myId = useMyId();
  const { isMine } = useRentalOwnerInfo();
  const { has } = useMySavedRentals(myId);
  const toggleSaved = useRentalSaved((s) => s.toggle);
  const archive = useArchiveRental();
  const remove = useDeleteRental();

  const [index, setIndex] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rentaldashboard/home" as Href);
  };

  const ownerId = rentalOwnerIdOf(rental);
  const ownerName = rentalOwnerNameOf(rental);
  const mine = isMine(ownerId);

  const slides = useMemo<Slide[]>(() => {
    if (!rental) return [];
    return [
      ...usable(allImages(rental.itemPhotos)).map((uri) => ({
        type: "image" as const,
        uri,
      })),
      ...usable(allVideos(rental.video).map(playableVideo)).map((uri) => ({
        type: "video" as const,
        uri,
      })),
    ];
  }, [rental]);

  /** opens slide number i (a photo OR a video) full screen */
  const openAt = (i: number) => {
    if (i < 0 || i >= slides.length) return;
    setViewerIndex(i);
    setViewer(i);
  };

  const messageOwner = () => {
    if (!rental) return;
    router.push({
      pathname: "/chats/[id]",
      params: {
        id: ownerId,
        name: ownerName || "Rental owner",
        context: [rental.itemName, rental.location].filter(Boolean).join(" · "),
      },
    } as Href);
  };

  const confirmArchive = () =>
    showDialog({
      variant: "warning",
      title: "Archive this listing?",
      message:
        "It will be hidden from renters. You can restore it any time from My Rentals.",
      primaryLabel: "Archive",
      secondaryLabel: "Cancel",
      errorTitle: "Could not archive",
      onPrimary: async () => {
        await archive.mutateAsync(rental!._id);
        goBack();
      },
    });

  const confirmDelete = () =>
    showDialog({
      variant: "warning",
      title: "Delete this listing?",
      message:
        "Renters will no longer see it. This can’t be undone from the app.",
      primaryLabel: "Delete",
      primaryDestructive: true,
      secondaryLabel: "Cancel",
      errorTitle: "Could not delete",
      onPrimary: async () => {
        await remove.mutateAsync(rental!._id);
        goBack();
      },
    });

  /* ----------------------- loading / error: simple page ----------------------- */
  if (query.isLoading || query.isError || !rental) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar
          style={t.statusBar}
          backgroundColor={t.bgTop}
          translucent={false}
        />
        <SafeAreaView
          style={{ flex: 1 }}
          edges={["top", "left", "right", "bottom"]}
        >
          <View style={styles.plainTop}>
            <Pressable
              onPress={goBack}
              style={styles.plainBack}
              accessibilityLabel="Go back"
            >
              <Feather name="chevron-left" size={22} color={t.text} />
            </Pressable>
            <Text style={styles.plainTitle}>Rental details</Text>
            <View style={styles.plainBack} />
          </View>
          <View style={styles.center}>
            {query.isLoading ? (
              <RentalDetailsSkeleton />
            ) : (
              <View style={styles.center}>
                <Text style={styles.errTitle}>Couldn’t load this rental</Text>
                <Text style={styles.errSub}>
                  {getErrorMessage(query.error)}
                </Text>
                <Pressable style={styles.retry} onPress={() => query.refetch()}>
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              </View>
            )}
          </View>
        </SafeAreaView>
        {dialog}
      </View>
    );
  }

  const status = availabilityOf(rental);
  const ended = status.state === "ended";
  const saved = has(rental._id);
  const unit = durationUnit(rental.pricingDuration);
  const heroHeight = HERO_HEIGHT + insets.top;

  const renderSlide = ({ item, index: i }: { item: Slide; index: number }) =>
    item.type === "image" ? (
      <Pressable onPress={() => openAt(i)}>
        <Image
          source={{ uri: item.uri }}
          style={{ width, height: heroHeight, backgroundColor: t.w(0.12) }}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
        />
      </Pressable>
    ) : Math.abs(i - index) > 1 ? (
      <View style={{ width, height: heroHeight, backgroundColor: "#000" }} />
    ) : (
      <VideoSlide
        uri={item.uri}
        width={width}
        height={heroHeight}
        active={focused && viewer === null && i === index}
        onPress={() => openAt(i)}
      />
    );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* the photo runs behind the status bar */}
      <StatusBar style="light" backgroundColor="transparent" translucent />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        {/* ------------------------------ Photos ------------------------------ */}
        <View style={{ height: heroHeight, backgroundColor: t.w(0.12) }}>
          {slides.length > 0 ? (
            <FlatList<Slide>
              data={slides}
              keyExtractor={(s, i) => `${s.type}-${i}`}
              renderItem={renderSlide}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              removeClippedSubviews={false}
              getItemLayout={(_d, i) => ({
                length: width,
                offset: width * i,
                index: i,
              })}
              onMomentumScrollEnd={(e) =>
                setIndex(Math.round(e.nativeEvent.contentOffset.x / width))
              }
              extraData={index}
            />
          ) : (
            <View style={styles.noPhoto}>
              <Feather name="image" size={44} color={t.w(0.3)} />
              <Text style={styles.noPhotoText}>No photos yet</Text>
            </View>
          )}

          {/* a soft DARK shade at the very top so the white buttons stay readable */}
          <LinearGradient
            colors={["rgba(0,0,0,0.45)", "rgba(0,0,0,0)"]}
            style={[styles.topShade, { height: insets.top + 90 }]}
            pointerEvents="none"
          />

          {slides.length > 1 && (
            <>
              <View style={styles.dots} pointerEvents="none">
                {slides.map((_, i) => (
                  <View
                    key={i}
                    style={[styles.dot, i === index && styles.dotOn]}
                  />
                ))}
              </View>
            </>
          )}
        </View>

        {/* ------------------------------ Details sheet ------------------------------ */}
        <View style={styles.sheet}>
          <View style={styles.chipRow}>
            <View style={styles.chip}>
              <Text style={styles.chipText}>
                {categoryLabel(rental.category)}
              </Text>
            </View>
            <View
              style={[
                styles.pill,
                status.state === "available" ? styles.pillOk : styles.pillOff,
              ]}
            >
              <View
                style={[
                  styles.pillDot,
                  {
                    backgroundColor:
                      status.state === "available" ? t.green : t.amber,
                  },
                ]}
              />
              <Text
                style={[
                  styles.pillText,
                  status.state === "available"
                    ? styles.pillTextOk
                    : styles.pillTextOff,
                ]}
              >
                {status.label}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{rental.itemName}</Text>
          <View style={styles.metaRow}>
            <Feather name="map-pin" size={14} color={ORANGE} />
            <Text style={styles.meta}>{rental.location}</Text>
          </View>

          {/* price */}
          <View style={styles.priceCard}>
            <View>
              <Text style={styles.priceLabel}>Rental price</Text>
              <Text style={styles.price}>
                {formatNaira(rental.rentalPrice)}
                <Text style={styles.priceUnit}> / {unit}</Text>
              </Text>
            </View>
            <View style={styles.depositBox}>
              <Text style={styles.priceLabel}>Refundable deposit</Text>
              <Text style={styles.deposit}>
                {formatNaira(rental.refundableSecurityDeposit)}
              </Text>
            </View>
          </View>

          {/* quick facts */}
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.factGrid}>
            <Fact
              icon="check-circle"
              label="Condition"
              value={
                toOptionLabel(ITEM_CONDITION_OPTIONS, rental.itemCondition) ||
                "Not stated"
              }
            />
            <Fact
              icon="truck"
              label="Handover"
              value={
                toOptionLabel(AVAILABLE_FOR_OPTIONS, rental.availableFor) ||
                "Not stated"
              }
            />
            <Fact
              icon="credit-card"
              label="Payment"
              value={
                toOptionLabel(
                  PAYMENT_REQUIREMENT_OPTIONS,
                  rental.paymentRequirement,
                ) || "Not stated"
              }
              wide
            />
            <Fact
              icon="calendar"
              label="Available"
              value={`${formatDate(rental.availableFrom)} to ${formatDate(rental.availableUntil)}`}
              wide
            />
          </View>

          {!!rental.description && (
            <InfoCard icon="file-text" title="About this item">
              {rental.description}
            </InfoCard>
          )}
          {!!rental.rentalRequirements && (
            <InfoCard icon="clipboard" title="Rental requirements">
              {rental.rentalRequirements}
            </InfoCard>
          )}
          {!!rental.rentalTerms && (
            <InfoCard icon="book-open" title="Terms & conditions">
              {rental.rentalTerms}
            </InfoCard>
          )}

          {!mine && (
            <View style={styles.trustCard}>
              <View style={styles.trustIcon}>
                <MaterialCommunityIcons
                  name="shield-check"
                  size={22}
                  color={t.green}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.trustTitle}>
                  {ownerName
                    ? `Listed by ${ownerName}`
                    : "Verified rental owner"}
                </Text>
                <Text style={styles.trustSub}>
                  Owners on Ridify pass identity verification before they can
                  list items.
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ------------------------- buttons on top of the photo ------------------------- */}
      <View
        style={[styles.topButtons, { top: insets.top + 10 }]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={goBack}
          style={styles.glassBtn}
          accessibilityLabel="Go back"
        >
          <Feather name="chevron-left" size={22} color="#FFFFFF" />
        </Pressable>

        <View style={styles.topCenter} pointerEvents="none">
          {slides.length > 1 && (
            <View style={styles.counter}>
              <Feather
                name={slides[index]?.type === "video" ? "video" : "image"}
                size={12}
                color="#FFF"
              />
              <Text style={styles.counterText}>
                {index + 1} / {slides.length}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.topRight}>
          {slides.length > 0 && (
            <Pressable
              onPress={() => openAt(index)}
              style={styles.glassBtn}
              accessibilityRole="button"
              accessibilityLabel="View full screen"
            >
              <Feather name="maximize-2" size={18} color="#FFFFFF" />
            </Pressable>
          )}
          {!mine && (
            <Pressable
              onPress={() => toggleSaved(myId, rental)}
              style={styles.glassBtn}
              accessibilityLabel="Save rental"
            >
              <MaterialCommunityIcons
                name={saved ? "heart" : "heart-outline"}
                size={21}
                color={saved ? "#FF5A5F" : "#FFFFFF"}
              />
            </Pressable>
          )}
        </View>
      </View>

      {/* --------------------------- fixed bottom bar --------------------------- */}
      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}
      >
        {mine ? (
          <>
            <Pressable
              style={[styles.ownBtn, styles.ownPrimary]}
              onPress={() =>
                router.push(`/rentals/list?id=${rental._id}` as Href)
              }
            >
              <Feather name="edit-2" size={16} color={t.onBtn} />
              <Text style={[styles.ownText, { color: t.onBtn }]}>Edit</Text>
            </Pressable>
            <Pressable style={styles.ownBtn} onPress={confirmArchive}>
              <Feather name="archive" size={16} color={t.text} />
              <Text style={styles.ownText}>Archive</Text>
            </Pressable>
            <Pressable style={styles.ownBtn} onPress={confirmDelete}>
              <Feather name="trash-2" size={16} color={t.red} />
              <Text style={[styles.ownText, { color: t.red }]}>Delete</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Pressable
              onPress={messageOwner}
              style={({ pressed }) => [
                styles.msgBtn,
                pressed && { opacity: 0.85 },
              ]}
              accessibilityLabel="Message owner"
            >
              <Feather name="message-circle" size={22} color={t.text} />
            </Pressable>
            <Pressable
              onPress={() =>
                router.push(
                  `/rentals/request-new?rentalId=${rental._id}` as Href,
                )
              }
              disabled={ended}
              style={({ pressed }) => [
                styles.reqBtn,
                (pressed || ended) && { opacity: 0.6 },
              ]}
            >
              <Text style={styles.reqText}>
                {ended ? "No longer available" : "Request to rent"}
              </Text>
              {!ended && (
                <Feather name="arrow-right" size={18} color={t.onBtn} />
              )}
            </Pressable>
          </>
        )}
      </View>

      {/* --------------------------- full screen photos --------------------------- */}
      <Modal
        visible={viewer !== null}
        animationType="fade"
        onRequestClose={() => setViewer(null)}
        statusBarTranslucent
      >
        <View style={styles.viewer}>
          <FlatList
            data={slides}
            keyExtractor={(sl, i) => `${sl.type}-${i}`}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={Math.max(
              0,
              Math.min(viewer ?? 0, slides.length - 1),
            )}
            getItemLayout={(_d, i) => ({
              length: width,
              offset: width * i,
              index: i,
            })}
            onMomentumScrollEnd={(e) =>
              setViewerIndex(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            extraData={viewerIndex}
            renderItem={({ item, index: i }) =>
              item.type === "image" ? (
                <Image
                  source={{ uri: item.uri }}
                  style={{ width, height: screenHeight }}
                  contentFit="contain"
                />
              ) : Math.abs(i - viewerIndex) > 1 ? (
                <View
                  style={{
                    width,
                    height: screenHeight,
                    backgroundColor: "#000",
                  }}
                />
              ) : (
                <FullscreenVideo
                  uri={item.uri}
                  width={width}
                  height={screenHeight}
                  active={viewer !== null && i === viewerIndex}
                />
              )
            }
          />
          {slides.length > 1 && (
            <View
              style={[styles.viewerCount, { top: insets.top + 18 }]}
              pointerEvents="none"
            >
              <Text style={styles.counterText}>
                {viewerIndex + 1} / {slides.length}
              </Text>
            </View>
          )}
          <Pressable
            onPress={() => setViewer(null)}
            style={[styles.viewerClose, { top: insets.top + 10 }]}
            accessibilityLabel="Close"
          >
            <Feather name="x" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      </Modal>

      {dialog}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },

    /* loading / error */
    plainTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    plainBack: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    plainTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 30,
    },
    errTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
      textAlign: "center",
    },
    errSub: {
      marginTop: 8,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    retry: {
      marginTop: 20,
      paddingHorizontal: 28,
      height: 48,
      borderRadius: 16,
      backgroundColor: t.btn,
      alignItems: "center",
      justifyContent: "center",
    },
    retryText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.onBtn,
    },

    /* photos */
    noPhoto: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    noPhotoText: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 13,
      color: t.muted,
    },
    topShade: { position: "absolute", top: 0, left: 0, right: 0 },
    topButtons: {
      position: "absolute",
      left: 16,
      right: 16,
      flexDirection: "row",
      alignItems: "center",
    },
    glassBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.42)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.2)",
    },
    topCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
    topRight: { flexDirection: "row", alignItems: "center", gap: 10 },
    counter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    counterText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: "#FFFFFF",
    },
    dots: {
      position: "absolute",
      bottom: 44,
      alignSelf: "center",
      flexDirection: "row",
      gap: 5,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "rgba(255,255,255,0.55)",
    },
    dotOn: { width: 20, backgroundColor: ORANGE },

    /* sheet */
    sheet: {
      marginTop: -28,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      backgroundColor: t.bg,
      paddingHorizontal: 20,
      paddingTop: 22,
    },
    chipRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: t.orangeSoft,
    },
    chipText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.accentText,
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    pillDot: { width: 7, height: 7, borderRadius: 4 },
    pillOk: { backgroundColor: t.greenSoft },
    pillOff: { backgroundColor: t.amberSoft },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 12 },
    pillTextOk: { color: t.green },
    pillTextOff: { color: t.amber },
    title: {
      marginTop: 14,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 25,
      lineHeight: 32,
      letterSpacing: -0.4,
      color: t.text,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 8,
    },
    meta: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      color: t.muted,
    },

    priceCard: {
      marginTop: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    priceLabel: {
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 11,
      color: t.muted,
    },
    price: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 24,
      color: t.text,
    },
    priceUnit: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    depositBox: {
      alignItems: "flex-end",
      paddingLeft: 14,
      borderLeftWidth: 1,
      borderLeftColor: t.w(0.1),
    },
    deposit: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },

    sectionTitle: {
      marginTop: 26,
      marginBottom: 12,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 17,
      color: t.text,
    },
    factGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    fact: {
      width: "48.4%",
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 18,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    factWide: { width: "100%" },
    factIcon: {
      width: 34,
      height: 34,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.orangeSoft,
    },
    factLabel: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.muted,
    },
    factValue: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },

    infoCard: {
      marginTop: 14,
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    infoHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    infoTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    infoBody: {
      marginTop: 12,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 22,
      color: t.textSoft,
    },

    trustCard: {
      marginTop: 18,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.greenSoft,
    },
    trustIcon: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.isDark ? "rgba(255,255,255,0.08)" : "#FFFFFF",
    },
    trustTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },
    trustSub: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 17,
      color: t.muted,
    },

    /* bottom bar */
    footer: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 20,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: t.w(0.08),
      backgroundColor: t.bg,
    },
    msgBtn: {
      width: 56,
      height: 56,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: t.w(0.18),
      backgroundColor: t.card,
    },
    reqBtn: {
      flex: 1,
      height: 56,
      borderRadius: 18,
      backgroundColor: t.btn,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    reqText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.onBtn,
    },
    ownBtn: {
      flex: 1,
      height: 52,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: t.w(0.18),
      backgroundColor: t.card,
    },
    ownPrimary: { backgroundColor: t.btn, borderColor: t.btn },
    ownText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 13,
      color: t.text,
    },

    /* full screen viewer */
    viewer: { flex: 1, backgroundColor: "#000000" },
    viewerCount: {
      position: "absolute",
      alignSelf: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.18)",
    },
    viewerClose: {
      position: "absolute",
      right: 16,
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.18)",
    },
  });
