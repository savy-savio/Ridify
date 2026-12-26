import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Href, router, Stack, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { SelectField, TextField } from "../../components/artisan/kyc-ui";
import { AUTH, AuthBackground } from "../../components/auth/auth-ui";
import { DateField } from "../../components/rental/date-field";
import { RequestFormSkeleton } from "../../components/rental/rental-skeletons";
import { getErrorMessage } from "../../lib/api/client";
import {
  buildPreferredDate,
  formatInspectionDate,
  parseTime,
  TIME_SLOTS,
} from "../../lib/api/inspection";
import { useRental } from "../../lib/api/queries/rental";
import { useCreateRentalRequest } from "../../lib/api/queries/rentalRequest";
import { priceLabel, toDateKey, todayKey } from "../../lib/rental-format";

const ORANGE = AUTH.orange;

/** Ask the owner to rent an item: pick a day, a time and add a note. */
export default function RequestToRent() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { rentalId } = useLocalSearchParams<{ rentalId: string }>();

  const rentalQuery = useRental(rentalId); // GET /api/v1/rental/rental/{id}
  const rental = rentalQuery.data;
  const create = useCreateRentalRequest(); // POST /api/v1/request/create/{id}

  const [dateKey, setDateKey] = useState("");
  const [time, setTime] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const today = useMemo(() => todayKey(), []);
  const firstDay = rental ? toDateKey(rental.availableFrom) : "";
  const lastDay = rental ? toDateKey(rental.availableUntil) : "";
  const minKey = firstDay > today ? firstDay : today;

  // a time that has already passed today can't be chosen
  const isPast = (slot: string) => {
    if (dateKey !== today) return false;
    const s = parseTime(slot);
    if (!s) return false;
    const now = new Date();
    return s.hours * 60 + s.minutes <= now.getHours() * 60 + now.getMinutes();
  };
  const slots = TIME_SLOTS.filter((s) => !isPast(s));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/rentaldashboard/home" as Href);
  };

  const submit = () => {
    setError("");
    if (!rental) return;
    if (!dateKey) return setError("Pick the day you want to rent it.");
    if (!time) return setError("Pick a time for the handover.");
    create.mutate(
      {
        rentalId: rental._id,
        input: {
          preferredDate: buildPreferredDate(dateKey, time),
          preferredTime: time,
          message,
        },
      },
      {
        onSuccess: () => setSent(true),
        onError: (e) => setError(getErrorMessage(e)),
      },
    );
  };

  const topBar = (
    <View style={styles.topBar}>
      <Pressable
        onPress={goBack}
        style={styles.roundBtn}
        accessibilityLabel="Go back"
      >
        <Feather name="chevron-left" size={22} color={t.text} />
      </Pressable>
      <Text style={styles.topTitle}>Request to rent</Text>
      <View style={styles.roundBtn} />
    </View>
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar
        style={t.statusBar}
        backgroundColor={t.bgTop}
        translucent={false}
      />
      <AuthBackground />

      <SafeAreaView
        style={{ flex: 1 }}
        edges={["top", "left", "right", "bottom"]}
      >
        {topBar}

        {rentalQuery.isLoading ? (
          <View style={styles.center}>
            <RequestFormSkeleton />
          </View>
        ) : rentalQuery.isError || !rental ? (
          <View style={styles.center}>
            <Text style={styles.title}>Couldn’t load this rental</Text>
            <Text style={styles.sub}>{getErrorMessage(rentalQuery.error)}</Text>
            <Pressable
              style={styles.mainBtn}
              onPress={() => rentalQuery.refetch()}
            >
              <Text style={styles.mainBtnText}>Try again</Text>
            </Pressable>
          </View>
        ) : sent ? (
          <View style={styles.center}>
            <View style={styles.successCircle}>
              <Feather name="check" size={32} color={t.green} />
            </View>
            <Text style={styles.title}>Request sent!</Text>
            <Text style={styles.sub}>
              We’ve sent your request for{" "}
              {formatInspectionDate(buildPreferredDate(dateKey, time))} at{" "}
              {time} to the owner. You’ll see their answer under My rental
              requests.
            </Text>
            <Pressable
              style={[styles.mainBtn, { alignSelf: "stretch" }]}
              onPress={() =>
                router.replace("/rentals/requests?as=renter" as Href)
              }
            >
              <Text style={styles.mainBtnText}>View my requests</Text>
            </Pressable>
            <Pressable onPress={goBack} style={{ marginTop: 14 }}>
              <Text style={styles.link}>Back to rental</Text>
            </Pressable>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.summary}>
                {rental.itemPhotos?.[0] ? (
                  <Image
                    source={{ uri: rental.itemPhotos[0] }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.thumb, styles.thumbEmpty]}>
                    <Feather name="package" size={22} color={t.accentText} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {rental.itemName}
                  </Text>
                  <Text style={styles.itemLoc} numberOfLines={1}>
                    {rental.location}
                  </Text>
                  <Text style={styles.itemPrice}>{priceLabel(rental)}</Text>
                </View>
              </View>

              <DateField
                label="Preferred date"
                required
                value={dateKey}
                minDate={minKey}
                maxDate={lastDay || undefined}
                onChange={(k) => {
                  setDateKey(k);
                  setError("");
                  if (time && k === today && isPast(time)) setTime("");
                }}
              />
              <SelectField
                label="Preferred time"
                required
                value={time}
                placeholder="Select a time"
                options={slots}
                onSelect={(v) => {
                  setTime(v);
                  setError("");
                }}
              />
              <TextField
                label="Message to the owner"
                value={message}
                onChangeText={setMessage}
                placeholder="e.g. I would like to rent it for a weekend event"
                multiline
                textAlignVertical="top"
                style={{ minHeight: 90 }}
                maxLength={500}
              />

              {!!error && <Text style={styles.error}>{error}</Text>}

              <Pressable
                style={({ pressed }) => [
                  styles.mainBtn,
                  (create.isPending || pressed) && { opacity: 0.85 },
                ]}
                onPress={submit}
                disabled={create.isPending}
              >
                {create.isPending ? (
                  <ActivityIndicator color={t.onBtn} />
                ) : (
                  <Text style={styles.mainBtnText}>Send request</Text>
                )}
              </Pressable>
              <Text style={styles.note}>
                The owner will be notified. Payment and handover are agreed with
                them directly.
              </Text>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    topBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    roundBtn: {
      width: 42,
      height: 42,
      borderRadius: 21,
      alignItems: "center",
      justifyContent: "center",
    },
    topTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 18,
      color: t.text,
    },
    content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40 },

    summary: {
      flexDirection: "row",
      gap: 14,
      padding: 12,
      marginBottom: 24,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    thumb: {
      width: 76,
      height: 76,
      borderRadius: 14,
      backgroundColor: t.w(0.08),
    },
    thumbEmpty: { alignItems: "center", justifyContent: "center" },
    itemName: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      lineHeight: 20,
      color: t.text,
    },
    itemLoc: {
      marginTop: 3,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.muted,
    },
    itemPrice: {
      marginTop: 6,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 14,
      color: t.text,
    },

    error: {
      marginBottom: 14,
      fontFamily: "PlusJakartaSans-Medium",
      fontSize: 13,
      color: t.red,
    },
    mainBtn: {
      height: 58,
      borderRadius: 18,
      backgroundColor: t.btn,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 6,
      paddingHorizontal: 24,
    },
    mainBtnText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.onBtn,
    },
    note: {
      marginTop: 14,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      lineHeight: 18,
      color: t.muted,
    },

    center: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      padding: 28,
    },
    successCircle: {
      width: 76,
      height: 76,
      borderRadius: 38,
      backgroundColor: t.greenSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 18,
    },
    title: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 22,
      color: t.text,
      textAlign: "center",
    },
    sub: {
      marginTop: 10,
      marginBottom: 24,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 14,
      lineHeight: 21,
      color: t.muted,
    },
    link: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 14,
      color: t.accentText,
    },
  });
