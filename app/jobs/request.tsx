import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
import { FormError, PrimaryButton } from "../../components/auth/auth-ui";
import { InspectionScreen } from "../../components/inspection/inspection-ui";
import { getErrorMessage } from "../../lib/api/client";
import {
  TIME_SLOTS,
  buildPreferredDate,
  formatInspectionDate,
  parseTime,
  toDateKey,
} from "../../lib/api/inspection";
import { useCreateServiceRequest } from "../../lib/api/queries/artisan";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const initialsOf = (name?: string) =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

/**
 * Ask an artisan to do a job: pick a day, pick a time, describe the work.
 * Open it with:
 * router.push({ pathname: "/jobs/request", params: { artisanId, name, trade, location, image } })
 * (only artisanId is required, the rest is shown on the artisan card)
 */
export default function RequestArtisan() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { artisanId, name, trade, location, image } = useLocalSearchParams<{
    artisanId: string;
    name?: string;
    trade?: string;
    location?: string;
    image?: string;
  }>();
  const create = useCreateServiceRequest();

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
      if (inputRef.current?.isFocused()) scrollToMessage();
    });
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
    if (!artisanId) return setError("This artisan could not be found.");
    if (!dateKey) return setError("Pick a day for the job.");
    if (!time) return setError("Pick a time for the job.");
    if (!message.trim()) return setError("Tell the artisan what you need done.");

    create.mutate(
      {
        artisanId,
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
      <InspectionScreen title="Request a service">
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={t.statusBar} />
        <View style={styles.success}>
          <View style={styles.successCircle}>
            <Feather name="check" size={32} color={t.green} />
          </View>
          <Text style={styles.successTitle}>Request sent!</Text>
          <Text style={styles.successText}>
            We’ve sent your request for {formatInspectionDate(buildPreferredDate(dateKey, time))} at{" "}
            {time}
            {name ? ` to ${name}` : " to the artisan"}. They’ll get back to you soon.
          </Text>
          <View style={{ width: "100%", gap: 10, marginTop: 18 }}>
            <PrimaryButton label="Done" onPress={() => router.back()} />
          </View>
        </View>
      </InspectionScreen>
    );
  }

  return (
    <InspectionScreen
      title="Request a service"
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
            { paddingBottom: keyboardHeight > 0 ? keyboardHeight + 24 : 24 },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          showsVerticalScrollIndicator={false}
        >
          {!!name && (
            <View style={styles.artisanBox}>
              {image ? (
                <Image
                  source={{ uri: image }}
                  style={styles.avatar}
                  contentFit="cover"
                  transition={150}
                  cachePolicy="memory-disk"
                />
              ) : (
                <View style={[styles.avatar, styles.avatarEmpty]}>
                  <Text style={styles.avatarText}>{initialsOf(name)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.artisanName}>
                  {name}
                </Text>
                {!!trade && (
                  <Text numberOfLines={1} style={styles.artisanTrade}>
                    {trade}
                  </Text>
                )}
                {!!location && (
                  <View style={styles.artisanLine}>
                    <Feather name="map-pin" size={11} color={t.muted} />
                    <Text numberOfLines={1} style={styles.artisanMeta}>
                      {location}
                    </Text>
                  </View>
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

          <Text style={styles.label}>What do you need done?</Text>
          <TextInput
            ref={inputRef}
            style={styles.input}
            value={message}
            onChangeText={(text) => {
              setMessage(text);
              setError("");
            }}
            placeholder="e.g. I need a leaking kitchen pipe fixed"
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
    artisanBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      borderRadius: 20,
      padding: 12,
      marginBottom: 6,
    },
    avatar: { width: 60, height: 60, borderRadius: 30 },
    avatarEmpty: {
      backgroundColor: t.orangeSoft,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: { fontFamily: "PlusJakartaSans-Bold", fontSize: 20, color: t.accentText },
    artisanName: { fontSize: 15, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    artisanTrade: {
      marginTop: 2,
      fontSize: 12,
      fontFamily: "PlusJakartaSans-SemiBold",
      color: t.accentText,
    },
    artisanLine: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 4 },
    artisanMeta: { flex: 1, fontSize: 11.5, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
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
  });