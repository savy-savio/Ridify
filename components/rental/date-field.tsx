import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import { Keyboard, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar } from "react-native-calendars";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AUTH } from "../auth/auth-ui";
import { FieldLabel } from "../artisan/kyc-ui";
import { keyToDisplay } from "../../lib/rental-format";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const ORANGE = AUTH.orange;

/** A date box that opens a calendar. value / onChange use "YYYY-MM-DD". */
export const DateField = ({
  label,
  required,
  value,
  onChange,
  minDate,
  maxDate,
  placeholder = "Select a date",
}: {
  label: string;
  required?: boolean;
  value: string;
  onChange: (key: string) => void;
  /** "YYYY-MM-DD": earlier days can not be picked */
  minDate?: string;
  /** "YYYY-MM-DD": later days can not be picked */
  maxDate?: string;
  placeholder?: string;
}) => {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.wrap}>
      <FieldLabel label={label} required={required} />
      <Pressable
        style={[styles.box, open && styles.boxOpen]}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
      >
        <Text style={[styles.value, !value && { color: t.placeholder }]}>
          {value ? keyToDisplay(value) : placeholder}
        </Text>
        <Feather name="calendar" size={18} color={t.text} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.sheetTitle}>{label}</Text>
          <Calendar
            // a new key makes the calendar pick up a light/dark theme change
            key={t.mode}
            current={value || minDate || undefined}
            minDate={minDate}
            maxDate={maxDate}
            markedDates={
              value ? { [value]: { selected: true, selectedColor: ORANGE } } : undefined
            }
            onDayPress={(d) => {
              onChange(d.dateString);
              setOpen(false);
            }}
            theme={{
              calendarBackground: "transparent",
              textSectionTitleColor: t.muted,
              dayTextColor: t.text,
              monthTextColor: t.text,
              textDisabledColor: t.w(0.25),
              arrowColor: ORANGE,
              todayTextColor: ORANGE,
              selectedDayBackgroundColor: ORANGE,
              selectedDayTextColor: "#FFFFFF",
              textDayFontFamily: "PlusJakartaSans-Regular",
              textMonthFontFamily: "PlusJakartaSans-Bold",
              textDayHeaderFontFamily: "PlusJakartaSans-SemiBold",
            }}
          />
        </View>
      </Modal>
    </View>
  );
};

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    wrap: { marginBottom: 22 },
    box: {
      minHeight: 56,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: t.w(0.14),
      backgroundColor: t.card,
      paddingHorizontal: 18,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    boxOpen: { borderColor: ORANGE },
    value: {
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 15,
      color: t.text,
    },
    backdrop: { flex: 1, backgroundColor: t.scrim },
    sheet: {
      backgroundColor: t.sheet,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 12,
      paddingTop: 10,
    },
    handle: {
      alignSelf: "center",
      width: 42,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.w(0.25),
      marginBottom: 12,
    },
    sheetTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 16,
      color: t.text,
      paddingHorizontal: 8,
      marginBottom: 8,
    },
  });
