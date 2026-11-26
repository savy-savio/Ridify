import React, { useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  InspectionCard,
  InspectionScreen,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { AUTH } from "../../components/auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import { useLandlordInspections } from "../../lib/api/queries/inspection";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "accepted", label: "Accepted" },
  { key: "declined", label: "Declined" },
] as const;

/** Inspection requests sent to the signed-in landlord */
export default function LandlordInspections() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, isLoading, isError, error, refetch, isRefetching } = useLandlordInspections();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");

  const shown = useMemo(
    () =>
      (data ?? []).filter(
        (i) => filter === "all" || String(i.status).toLowerCase() === filter,
      ),
    [data, filter],
  );

  return (
    <InspectionScreen title="Inspection requests">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={t.statusBar} />
      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const active = filter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <StateBox kind="loading" />
      ) : isError ? (
        <StateBox
          kind="error"
          title="Couldn’t load requests"
          message={getErrorMessage(error)}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(i) => i._id}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => refetch()}
              tintColor={AUTH.orange}
            />
          }
          ListEmptyComponent={
            <StateBox
              kind="empty"
              title={filter === "all" ? "No inspection requests" : `No ${filter} requests`}
              message="When someone asks to inspect one of your properties, it will show up here."
            />
          }
          renderItem={({ item }) => (
            <InspectionCard
              item={item}
              mode="landlord"
              onPress={() =>
                router.push({
                  pathname: "/inspection-requests/[id]",
                  params: { id: item._id },
                } as Href)
              }
            />
          )}
        />
      )}
    </InspectionScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    filters: { flexDirection: "row", gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
    chip: {
      paddingHorizontal: 14,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
      alignItems: "center",
      justifyContent: "center",
    },
    chipActive: { backgroundColor: t.primary, borderColor: t.primary },
    chipText: { fontSize: 12.5, fontFamily: "PlusJakartaSans-SemiBold", color: t.text },
    chipTextActive: { color: "#FFFFFF" },
    list: { paddingHorizontal: 20, paddingBottom: 30, flexGrow: 1 },
  });