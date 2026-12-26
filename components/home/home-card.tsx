import type { AppTheme } from "@/constants/app-theme";
import { useThemedStyles } from "@/hooks/use-app-theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AUTH } from "../auth/auth-ui";

const ORANGE = AUTH.orange;

/** The few fields a home card needs */
export interface HomeCardData {
  id: string;
  title: string;
  location: string;
  /** rent per year, in naira */
  price: number;
  image?: string;
  /** category label, e.g. "Apartment" */
  tag?: string;
  beds?: number;
  baths?: number;
  area?: number;
  /** the landlord passed verification */
  verified?: boolean;
}

const naira = (n: number) =>
  `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

/** A home on the dashboard: the same card the rental dashboard uses, for homes */
export const HomeCard = ({
  item,
  width,
  saved,
  onToggleSave,
  onPress,
}: {
  item: HomeCardData;
  width: number;
  saved: boolean;
  onToggleSave: () => void;
  onPress: () => void;
}) => {
  const styles = useThemedStyles(makeStyles);
  const hasSpecs = !!item.beds || !!item.baths || !!item.area;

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
        {item.image ? (
          <Image
            source={{ uri: item.image }}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={[styles.image, styles.imageFallback]}>
            <Feather name="home" size={28} color={ORANGE} />
          </View>
        )}
        <Pressable
          onPress={onToggleSave}
          hitSlop={8}
          style={styles.heart}
          accessibilityLabel={saved ? "Remove from saved" : "Save home"}
        >
          <MaterialCommunityIcons
            name={saved ? "heart" : "heart-outline"}
            size={18}
            color={saved ? "#EF4444" : "#1C2435"}
          />
        </Pressable>
      </View>

      <View style={styles.body}>
        {!!item.tag && (
          <Text style={styles.category} numberOfLines={1}>
            {item.tag}
          </Text>
        )}
        <Text style={styles.name} numberOfLines={2}>
          {item.title}
        </Text>
        <View style={styles.locRow}>
          <Feather name="map-pin" size={11} color={ORANGE} />
          <Text style={styles.loc} numberOfLines={1}>
            {item.location}
          </Text>
        </View>
        <Text style={styles.price} numberOfLines={1}>
          {naira(item.price)}
          <Text style={styles.unit}>/year</Text>
        </Text>
        {hasSpecs && (
          <View style={styles.specsRow}>
            {!!item.beds && (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{item.beds} bd</Text>
              </View>
            )}
            {!!item.baths && (
              <View style={styles.pill}>
                <Text style={styles.pillText}>{item.baths} ba</Text>
              </View>
            )}
            {!!item.area && (
              <Text style={styles.area} numberOfLines={1}>
                {item.area} ft²
              </Text>
            )}
          </View>
        )}
        {!!item.verified && (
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
    specsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 4,
    },
    pill: {
      borderRadius: 10,
      paddingHorizontal: 9,
      paddingVertical: 4,
      backgroundColor: t.w(0.07),
    },
    pillText: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 11,
      color: t.text,
    },
    area: {
      flexShrink: 1,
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
  });
