import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  availabilityOf,
  categoryLabel,
  durationUnit,
  formatNaira,
} from "../../lib/rental-format";
import { AUTH } from "../auth/auth-ui";

const ORANGE = AUTH.orange;

/** The few fields a card needs (a full Rental or a saved one both fit) */
export interface RentalCardData {
  id: string;
  itemName: string;
  category: string;
  location: string;
  rentalPrice: number;
  pricingDuration: string;
  photo?: string;
  availableFrom: string;
  availableUntil: string;
  /** shop / owner name, shown beside the availability pill */
  vendor?: string;
  /** shows the blue verified badge (default true: owners are KYC-verified) */
  verified?: boolean;
}

export const RentalCard = ({
  item,
  width,
  saved,
  onToggleSave,
  onPress,
}: {
  item: RentalCardData;
  width: number;
  saved: boolean;
  onToggleSave: () => void;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  const status = availabilityOf(item);
  const ok = status.state === "available";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { width },
        pressed && { opacity: 0.92 },
      ]}
    >
      <View style={styles.imageBox}>
        {item.photo ? (
          <Image
            source={{ uri: item.photo }}
            style={styles.image}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.image, styles.imageFallback]}>
            <MaterialCommunityIcons
              name="image-outline"
              size={30}
              color={ORANGE}
            />
          </View>
        )}
        <Pressable
          onPress={onToggleSave}
          hitSlop={8}
          style={styles.heart}
          accessibilityLabel={saved ? "Remove from saved" : "Save rental"}
        >
          <MaterialCommunityIcons
            name={saved ? "heart" : "heart-outline"}
            size={18}
            color={saved ? "#EF4444" : "#1C2435"}
          />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text style={styles.category} numberOfLines={1}>
          {categoryLabel(item.category)}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {item.itemName}
        </Text>
        <View style={styles.locRow}>
          <Feather name="map-pin" size={11} color={ORANGE} />
          <Text style={styles.loc} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        <Text style={styles.price} numberOfLines={1}>
          {formatNaira(item.rentalPrice)}
          <Text style={styles.unit}>/{durationUnit(item.pricingDuration)}</Text>
        </Text>
        <View style={styles.statusRow}>
          <View style={[styles.pill, ok ? styles.pillOk : styles.pillOff]}>
            <Text
              style={[
                styles.pillText,
                ok ? styles.pillTextOk : styles.pillTextOff,
              ]}
            >
              {status.label}
            </Text>
          </View>
          {!!item.vendor && (
            <Text style={styles.vendor} numberOfLines={1}>
              {item.vendor}
            </Text>
          )}
        </View>
        {item.verified !== false && (
          <View style={styles.verified}>
            <MaterialCommunityIcons
              name="check-decagram"
              size={12}
              color="#2563EB"
            />
          </View>
        )}
      </View>
    </Pressable>
  );
};

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    card: {
      borderRadius: 22,
      shadowColor: "#0B1B33",
      shadowOpacity: t.isDark ? 0 : 0.07,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: t.isDark ? 0 : 2,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      overflow: "hidden",
    },
    imageBox: { height: 128, backgroundColor: t.w(0.08) },
    image: { width: "100%", height: "100%" },
    imageFallback: { alignItems: "center", justifyContent: "center" },
    heart: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: "rgba(255,255,255,0.94)",
      alignItems: "center",
      justifyContent: "center",
    },
    body: { padding: 12, gap: 4 },
    category: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.accentText,
    },
    name: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      lineHeight: 19,
      color: t.text,
      minHeight: 38,
    },
    locRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    loc: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    price: {
      marginTop: 2,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
    },
    unit: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
    },
    vendor: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.muted,
    },
    verified: {
      alignSelf: "flex-start",
      marginTop: 6,
      width: 26,
      height: 18,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.blueSoft,
    },
    pill: {
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    pillOk: { backgroundColor: t.greenSoft },
    pillOff: { backgroundColor: t.amberSoft },
    pillText: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },
    pillTextOk: { color: t.green },
    pillTextOff: { color: t.amber },
  });
