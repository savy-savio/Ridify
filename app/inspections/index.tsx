import React from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  InspectionCard,
  InspectionScreen,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { AUTH } from "../../components/auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import { useMyInspections } from "../../lib/api/queries/inspection";
import { useTheme } from "@/hooks/use-app-theme";

/** The inspection requests the signed-in user has made */
export default function MyInspections() {
  const { theme: t } = useTheme();
  const { data, isLoading, isError, error, refetch, isRefetching } = useMyInspections();

  return (
    <InspectionScreen title="My inspections">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={t.statusBar} />
      {isLoading ? (
        <StateBox kind="loading" />
      ) : isError ? (
        <StateBox
          kind="error"
          title="Couldn’t load your inspections"
          message={getErrorMessage(error)}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          data={data ?? []}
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
              title="No inspections yet"
              message="Open a property and tap “Book inspection” to ask the landlord for a viewing."
            />
          }
          renderItem={({ item }) => (
            <InspectionCard
              item={item}
              mode="user"
              onPress={() =>
                router.push({
                  pathname: "/inspections/[id]",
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

const styles = StyleSheet.create({
  list: { paddingHorizontal: 20, paddingBottom: 30, flexGrow: 1 },
});