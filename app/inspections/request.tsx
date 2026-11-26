import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { Image } from "expo-image";
import { Feather } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FormError, PrimaryButton } from "../../components/auth/auth-ui";
import { InspectionScreen } from "../../components/inspection/inspection-ui";
import { getErrorMessage } from "../../lib/api/client";
import {
  TIME_SLOTS,
  buildPreferredDate,
  formatInspectionDate,
  formatNaira,
  parseTime,
  toDateKey,
} from "../../lib/api/inspection";
import { useCreateInspection } from "../../lib/api/queries/inspection";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/**
 * Ask to inspect a property: pick a day on the calendar, pick a time, add a note.
 * Open it with:
 * router.push({ pathname: "/inspections/request", params: { propertyId, title, image, location, price } })
 * (only propertyId is required, the rest is shown on the property card)
 */
export default function RequestInspection() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { propertyId, title, image, location, price } = useLocalSearchParams<{
    propertyId: string;
    title?: string;
    image?: string;
    location?: string;
    price?: string;
  }>();
  const create = useCreateInspection();

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const [dateKey, setDateKey] = useState("");
  const [time, setTime] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  // keep the message box visible when the keyboard opens
  const scrollRef = useRef<ScrollView>(null);
  const inputRef = useRef<TextInput>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollToMessage = () => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const show = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      // wait one frame so the extra bottom space exists, then scroll to the input
      if (inputRef.current?.isFocused()) scrollToMessage();
    });
    // when the keyboard closes the extra space goes away and the screen is back to normal
    const hide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // a time that has already passed today can't be chosen
  const isPastFor = (key: string, slot: string) => {
    if (key !== todayKey) return false;
    const s = parseTime(slot);
    if (!s) return false;
    const now = new Date();
    return s.hours * 60 + s.minutes <= now.getHours() * 60 + now.getMinutes();
  };
  const isPast = (slot: string) => isPastFor(dateKey, slot);

  const pickDate = (key: string) => {
    setDateKey(key);
    setError("");
    if (time && isPastFor(key, time)) setTime("");
  };

  const markedDates = dateKey
    ? { [dateKey]: { selected: true, selectedColor: t.primary } }
    : {};

  const submit = () => {
    setError("");
    if (!propertyId) return setError("This property could not be found.");
    if (!dateKey) return setError("Pick a day for the inspection.");
    if (!time) return setError("Pick a time for the inspection.");

    create.mutate(
      {
        propertyId,
        preferredDate: buildPreferredDate(dateKey, time),
        preferredTime: time,
        message,
      },
      {
        onSuccess: () => setSent(true),
        onError: (e) => setError(getErrorMessage(e)),
      },
    );
  };

  if (sent) {
    return (
      <InspectionScreen title="Book inspection">
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={t.statusBar} />
        <View style={styles.success}>
          <View style={styles.successCircle}>
            <Feather name="check" size={32} color={t.green} />
          </View>
          <Text style={styles.successTitle}>Inspection requested!</Text>
          <Text style={styles.successText}>
            We’ve sent your request for {formatInspectionDate(buildPreferredDate(dateKey, time))} at{" "}
            {time} to the landlord. You’ll see their answer under My inspections.
          </Text>
          <View style={{ width: "100%", gap: 10, marginTop: 18 }}>
            <PrimaryButton
              label="View my inspections"
              onPress={() => router.replace("/inspections")}
            />
            <Pressable style={styles.linkButton} onPress={() => router.back()}>
              <Text style={styles.linkText}>Back to property</Text>
            </Pressable>
          </View>
        </View>
      </InspectionScreen>
    );
  }

  return (
    <InspectionScreen
      title="Book inspection"
      footer={
        <View style={{ gap: 8 }}>
          <FormError message={error} />
          <PrimaryButton
            label="Send request"
            onPress={submit}
            loading={create.isPending}
          />
        </View>
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={t.statusBar} />
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[
            styles.content,
            // extra room under the message box while the keyboard is open
            { paddingBottom: keyboardHeight > 0 ? keyboardHeight + 24 : 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          showsVerticalScrollIndicator={false}
        >
          {!!title && (
            <View style={styles.propertyBox}>
              {image ? (
                <Image
                  source={{ uri: image }}
                  style={styles.propertyImage}
                  contentFit="cover"
                  transition={150}
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={[styles.propertyImage, styles.propertyImageEmpty]}>
                  <Feather name="home" size={22} color={t.accentText} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={styles.propertyText}>
                  {title}
                </Text>
                {!!location && (
                  <View style={styles.propertyLine}>
                    <Feather name="map-pin" size={11} color={t.muted} />
                    <Text numberOfLines={1} style={styles.propertyMeta}>
                      {location}
                    </Text>
                  </View>
                )}
                {!!formatNaira(price) && (
                  <Text style={styles.propertyPrice}>{formatNaira(price)}/year</Text>
                )}
              </View>
            </View>
          )}

          <Text style={styles.label}>Choose a day</Text>
          <View style={styles.calendarBox}>
            <Calendar
              key={t.mode}
              firstDay={1}
              minDate={todayKey}
              markedDates={markedDates}
              onDayPress={(day) => pickDate(day.dateString)}
              enableSwipeMonths
              theme={{
                calendarBackground: "transparent",
                textSectionTitleColor: t.faint,
                dayTextColor: t.text,
                todayTextColor: t.accentText,
                selectedDayBackgroundColor: t.primary,
                selectedDayTextColor: "#FFFFFF",
                textDisabledColor: t.faint,
                arrowColor: t.text,
                monthTextColor: t.text,
                textDayFontFamily: "PlusJakartaSans-SemiBold",
                textMonthFontFamily: "PlusJakartaSans-Bold",
                textDayHeaderFontFamily: "PlusJakartaSans-SemiBold",
                textDayFontSize: 13,
                textMonthFontSize: 15,
                textDayHeaderFontSize: 11,
              }}
            />
          </View>

          <Text style={styles.label}>Choose a time</Text>
          <View style={styles.slots}>
            {TIME_SLOTS.map((slot) => {
              const disabled = isPast(slot);
              const active = time === slot;
              return (
                <Pressable
                  key={slot}
                  disabled={disabled}
                  onPress={() => {
                    setTime(slot);
                    setError("");
                  }}
                  style={[
                    styles.slot,
                    active && styles.slotActive,
                    disabled && styles.slotDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      active && styles.slotTextActive,
                      disabled && { color: t.faint },
                    ]}
                  >
                    {slot}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {!!dateKey && !!time && (
            <View style={styles.summary}>
              <Feather name="calendar" size={15} color={t.accentText} />
              <Text style={styles.summaryText}>
                {formatInspectionDate(buildPreferredDate(dateKey, time))} at {time}
              </Text>
            </View>
          )}

          <Text style={styles.label}>Message (optional)</Text>
          <TextInput
            ref={inputRef}
            style={styles.input}
            value={message}
            onChangeText={setMessage}
            placeholder="e.g. I would like to see the apartment on a weekday morning"
            placeholderTextColor={t.placeholder}
            multiline
            maxLength={500}
            textAlignVertical="top"
            onFocus={scrollToMessage}
          />
        </ScrollView>
      </View>
    </InspectionScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    content: { paddingHorizontal: 20, paddingBottom: 24, gap: 10 },
    propertyBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      padding: 10,
      marginBottom: 6,
    },
    propertyImage: { width: 84, height: 84, borderRadius: 14 },
    propertyImageEmpty: {
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    propertyText: {
      fontSize: 14.5,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
    },
    propertyLine: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
    propertyMeta: { flex: 1, fontSize: 11.5, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    propertyPrice: {
      marginTop: 6,
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.accentText,
    },
    label: {
      fontSize: 13,
      fontFamily: "PlusJakartaSans-Bold",
      color: t.text,
      marginTop: 10,
    },
    calendarBox: {
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      padding: 8,
      overflow: "hidden",
    },
    slots: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    slot: {
      paddingHorizontal: 14,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    slotActive: { backgroundColor: t.primary, borderColor: t.primary },
    slotDisabled: { opacity: 0.45 },
    slotText: { fontSize: 12.5, fontFamily: "PlusJakartaSans-SemiBold", color: t.text },
    slotTextActive: { color: "#FFFFFF" },
    summary: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 4,
    },
    summaryText: { fontSize: 13, fontFamily: "PlusJakartaSans-SemiBold", color: t.accentText },
    input: {
      minHeight: 96,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 16,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 12,
      fontSize: 13.5,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.text,
    },

    success: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28 },
    successCircle: {
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: t.greenSoft,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 18,
    },
    successTitle: { fontSize: 21, fontFamily: "PlusJakartaSans-Bold", color: t.text, marginBottom: 8 },
    successText: {
      fontSize: 13.5,
      lineHeight: 20,
      textAlign: "center",
      fontFamily: "PlusJakartaSans-Regular",
      color: t.muted,
    },
    linkButton: { height: 44, alignItems: "center", justifyContent: "center" },
    linkText: { fontSize: 13.5, fontFamily: "PlusJakartaSans-SemiBold", color: t.accentText },
  });