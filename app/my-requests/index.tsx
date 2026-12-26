import type { AppTheme } from "@/constants/app-theme";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import { Feather } from "@expo/vector-icons";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { AUTH } from "../../components/auth/auth-ui";
import {
    InspectionScreen,
    InspectionStatusPill,
    StateBox,
} from "../../components/inspection/inspection-ui";
import { asArtisan } from "../../lib/api/artisan";
import { getErrorMessage } from "../../lib/api/client";
import { formatInspectionDate } from "../../lib/api/inspection";
import {
    useMyServiceRequest,
    useMyServiceRequests,
} from "../../lib/api/queries/artisan";
import type { MyServiceRequest } from "../../lib/api/types";

function RequestCard({ item }: { item: MyServiceRequest }) {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  // the list only sends the artisan's id, so load the full request for the name
  const listed = asArtisan(item.artisanId);
  const full = useMyServiceRequest(listed ? undefined : item._id);
  const artisan = listed ?? (full.data ? asArtisan(full.data.artisanId) : null);
  const reason = item.declineReason ?? full.data?.declineReason;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text numberOfLines={1} style={styles.name}>
          {artisan?.fullLegalName || "Artisan"}
        </Text>
        <InspectionStatusPill status={item.status} />
      </View>
      {!!artisan && (
        <Text style={styles.muted}>
          {[artisan.primaryTrade, artisan.cityOrLocation]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      )}
      {!!item.message && <Text style={styles.muted}>{item.message}</Text>}
      {!!reason && <Text style={styles.muted}>Reason: {reason}</Text>}
      <View style={styles.divider} />
      <View style={styles.whenRow}>
        <Feather name="calendar" size={13} color={t.accentText} />
        <Text style={styles.when}>
          {formatInspectionDate(item.preferredDate)} · {item.preferredTime}
        </Text>
      </View>
    </View>
  );
}

/** The service requests the signed-in user has sent to artisans */
export default function MyArtisanRequests() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data, isLoading, isError, error, refetch, isRefetching } =
    useMyServiceRequests();

  return (
    <InspectionScreen title="My artisan requests">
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
              message="When you ask an artisan to do a job, it will show up here."
            />
          }
          renderItem={({ item }) => <RequestCard item={item} />}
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
    top: { flexDirection: "row", alignItems: "center", gap: 10 },
    name: {
      flex: 1,
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    muted: {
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
