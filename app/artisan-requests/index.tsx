import { Feather } from "@expo/vector-icons";
import { Stack, router, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AUTH } from "../../components/auth/auth-ui";
import {
  InspectionScreen,
  InspectionStatusPill,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { asClient } from "../../lib/api/artisan";
import { getErrorMessage } from "../../lib/api/client";
import { formatInspectionDate } from "../../lib/api/inspection";
import { useArtisanApplications } from "../../lib/api/queries/artisan";
import type { ArtisanApplication } from "../../lib/api/types";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** The service requests clients have sent to the signed-in artisan */
export default function ArtisanRequests() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, isLoading, isError, error, refetch, isRefetching } =
    useArtisanApplications();

  const renderItem = ({ item }: { item: ArtisanApplication }) => {
    const client = asClient(item.userId);
    return (
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/artisan-requests/[id]",
            params: { id: item._id },
          } as Href)
        }
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
      >
        <View style={styles.top}>
          <Text numberOfLines={1} style={styles.name}>
            {client?.fullName || "A client"}
          </Text>
          <InspectionStatusPill status={item.status} />
        </View>
        {!!item.message && (
          <Text numberOfLines={2} style={styles.message}>
            {item.message}
          </Text>
        )}
        <View style={styles.divider} />
        <View style={styles.whenRow}>
          <Feather name="calendar" size={13} color={t.accentText} />
          <Text style={styles.when}>
            {formatInspectionDate(item.preferredDate)} · {item.preferredTime}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <InspectionScreen title="Service requests">
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={t.statusBar} />
      {isLoading ? (
        <StateBox kind="loading" />
      ) : isError ? (
        <StateBox
          kind="error"
          title="Couldn’t load your requests"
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
              title="No requests yet"
              message="When a client asks to hire you, the request will show up here."
            />
          }
          renderItem={renderItem}
        />
      )}
    </InspectionScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    list: { paddingHorizontal: 20, paddingBottom: 30, flexGrow: 1 },
    card: {
      padding: 16,
      borderRadius: 20,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.cardBorder,
    },
    top: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    name: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    message: {
      marginTop: 8,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 13,
      color: t.muted,
    },
    divider: { height: 1, backgroundColor: t.divider, marginVertical: 12 },
    whenRow: { flexDirection: "row", alignItems: "center", gap: 6 },
    when: {
      fontFamily: "PlusJakartaSans-SemiBold",
      fontSize: 13,
      color: t.text,
    },
  });
