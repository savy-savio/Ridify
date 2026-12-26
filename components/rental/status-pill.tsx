import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/hooks/use-app-theme";

const LABEL: Record<string, string> = {
  pending: "Pending",
  accepted: "Accepted",
  declined: "Rejected",
  rejected: "Rejected",
  completed: "Completed",
  cancelled: "Cancelled",
};

/** A small coloured badge for a request's status */
export const StatusPill = ({ status }: { status: string }) => {
  const { theme: t } = useTheme();
  const key = (status ?? "").toLowerCase();
  const tone =
    key === "accepted"
      ? { bg: t.greenSoft, fg: t.green }
      : key === "declined" || key === "rejected"
        ? { bg: t.redSoft, fg: t.red }
        : key === "completed"
          ? { bg: t.blueSoft, fg: t.blue }
          : key === "cancelled"
            ? { bg: t.w(0.08), fg: t.muted }
            : { bg: t.amberSoft, fg: t.amber };
  return (
    <View style={[styles.pill, { backgroundColor: tone.bg }]}>
      <Text style={[styles.text, { color: tone.fg }]}>{LABEL[key] ?? status}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: { alignSelf: "flex-start", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  text: { fontFamily: "PlusJakartaSans-SemiBold", fontSize: 11 },
});
