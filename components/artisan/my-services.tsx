import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { getErrorMessage } from "../../lib/api/client";
import { rateTypeLabel, useMyServices } from "../../lib/api/myServices";

/** "My services" section on the artisan's home screen */
export function MyServices() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data = [], isLoading, isError, error, refetch } = useMyServices();

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>My services</Text>
      {isLoading ? (
        <ActivityIndicator color={t.accentText} />
      ) : isError ? (
        <Pressable onPress={() => refetch()}>
          <Text style={styles.muted}>
            {getErrorMessage(error)} Tap to retry.
          </Text>
        </Pressable>
      ) : data.length === 0 ? (
        <Text style={styles.muted}>You haven’t uploaded a service yet.</Text>
      ) : (
        data.map((s) => (
          <View key={s._id} style={styles.card}>
            {s.photos?.[0] ? (
              <Image
                source={{ uri: s.photos[0] }}
                style={styles.photo}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.photo, styles.empty]}>
                <Feather name="tool" size={20} color={t.muted} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.name}>
                {s.service}
              </Text>
              <Text numberOfLines={1} style={styles.muted}>
                {[s.area, s.cityState].filter(Boolean).join(", ")}
              </Text>
              <Text style={styles.price}>
                ₦{Number(s.rate || 0).toLocaleString()} ·{" "}
                {rateTypeLabel(s.rateType)}
              </Text>
            </View>
          </View>
        ))
      )}
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    wrap: { marginTop: 22, gap: 12 },
    title: { fontFamily: "PlusJakartaSans-Bold", fontSize: 17, color: t.text },
    card: {
      flexDirection: "row",
      gap: 12,
      padding: 12,
      borderRadius: 18,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    photo: { width: 76, height: 76, borderRadius: 12 },
    empty: { alignItems: "center", justifyContent: "center" },
    name: { fontFamily: "PlusJakartaSans-Bold", fontSize: 15, color: t.text },
    muted: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    price: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.accentText,
    },
  });
