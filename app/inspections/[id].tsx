import React from "react";
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Feather } from "@expo/vector-icons";
import {
  InfoRow,
  InspectionScreen,
  InspectionStatusPill,
  Section,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { AUTH, PrimaryButton } from "../../components/auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import {
  asPerson,
  asProperty,
  formatInspectionDate,
  formatNaira,
  formatShortDate,
  placeLine,
  propertyIdOf,
} from "../../lib/api/inspection";
import { useMyInspection } from "../../lib/api/queries/inspection";
import { formatPhoneDisplay, normalizePhone } from "../../lib/format";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** One inspection request the signed-in user made */
export default function MyInspectionDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: item, isLoading, isError, error, refetch, isRefetching } = useMyInspection(id);

  const property = item ? asProperty(item.propertyId) : null;
  const landlord = item ? asPerson(item.landLordId) : null;
  const propertyId = item ? propertyIdOf(item) : "";
  const declined = ["declined", "rejected", "cancelled", "canceled"].includes(
    String(item?.status ?? "").toLowerCase(),
  );

  return (
    <InspectionScreen
      title="Inspection details"
      footer={
        item && propertyId ? (
          <PrimaryButton
            label="View property"
            onPress={() =>
              router.push({
                pathname: "/property/[id]",
                params: { id: propertyId },
              } as Href)
            }
          />
        ) : undefined
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={t.statusBar} />
      {isLoading ? (
        <StateBox kind="loading" />
      ) : isError || !item ? (
        <StateBox
          kind="error"
          title="Couldn’t load this request"
          message={isError ? getErrorMessage(error) : "It may have been removed."}
          onRetry={() => refetch()}
        />
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => refetch()}
              tintColor={AUTH.orange}
            />
          }
        >
          <View style={styles.statusRow}>
            <Text style={styles.sent}>
              {item.createdAt ? `Sent ${formatShortDate(item.createdAt)}` : "Inspection request"}
            </Text>
            <InspectionStatusPill status={item.status} />
          </View>

          {declined && !!item.declineReason && (
            <View style={styles.declineBox}>
              <Feather name="alert-circle" size={16} color={t.red} />
              <View style={{ flex: 1 }}>
                <Text style={styles.declineTitle}>Reason from the landlord</Text>
                <Text style={styles.declineText}>{item.declineReason}</Text>
              </View>
            </View>
          )}

          <Section title="Property">
            <Text style={styles.propertyTitle}>{property?.title ?? "Property"}</Text>
            <InfoRow icon="map-pin" label="Address" value={placeLine(property)} />
            <InfoRow icon="tag" label="Rent" value={formatNaira(property?.rent) ? `${formatNaira(property?.rent)}/year` : ""} />
          </Section>

          <Section title="Your preferred time">
            <InfoRow icon="calendar" label="Date" value={formatInspectionDate(item.preferredDate)} />
            <InfoRow icon="clock" label="Time" value={item.preferredTime} />
            <InfoRow icon="message-square" label="Your message" value={item.message} />
          </Section>

          {!!landlord && (
            <Section title="Landlord">
              <InfoRow icon="user" label="Name" value={landlord.fullName} />
              <InfoRow
                icon="phone"
                label="Phone"
                value={landlord.phoneNumber ? formatPhoneDisplay(landlord.phoneNumber) : ""}
                onPress={() =>
                  Linking.openURL(`tel:+234${normalizePhone(landlord.phoneNumber)}`).catch(() => {})
                }
              />
              <InfoRow
                icon="mail"
                label="Email"
                value={landlord.email}
                onPress={() => Linking.openURL(`mailto:${landlord.email}`).catch(() => {})}
              />
            </Section>
          )}
        </ScrollView>
      )}
    </InspectionScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    content: { paddingHorizontal: 20, paddingBottom: 24, gap: 14 },
    statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    sent: { fontSize: 12.5, fontFamily: "PlusJakartaSans-Regular", color: t.muted },
    propertyTitle: { fontSize: 16, fontFamily: "PlusJakartaSans-Bold", color: t.text },
    declineBox: {
      flexDirection: "row",
      gap: 10,
      backgroundColor: t.redSoft,
      borderRadius: 16,
      padding: 14,
    },
    declineTitle: { fontSize: 12.5, fontFamily: "PlusJakartaSans-Bold", color: t.red },
    declineText: {
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.text,
      marginTop: 2,
    },
  });