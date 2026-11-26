import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Feather } from "@expo/vector-icons";
import {
  InfoRow,
  InspectionScreen,
  InspectionStatusPill,
  Section,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { AUTH, FormError, PrimaryButton } from "../../components/auth/auth-ui";
import { getErrorMessage } from "../../lib/api/client";
import {
  INSPECTION_ACTION,
  asPerson,
  asProperty,
  formatInspectionDate,
  formatNaira,
  formatShortDate,
  placeLine,
} from "../../lib/api/inspection";
import {
  useLandlordInspection,
  useUpdateInspectionStatus,
} from "../../lib/api/queries/inspection";
import { formatPhoneDisplay, normalizePhone } from "../../lib/format";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** One inspection request sent to the signed-in landlord: approve it or decline it with a reason */
export default function LandlordInspectionDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: item, isLoading, isError, error, refetch, isRefetching } = useLandlordInspection(id);
  const update = useUpdateInspectionStatus();

  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");

  const property = item ? asProperty(item.propertyId) : null;
  const inspector = item ? asPerson(item.inspectorId) : null;
  const pending = String(item?.status ?? "").toLowerCase() === "pending";

  const answer = (status: string, declineReason?: string) => {
    if (!id) return;
    setActionError("");
    update.mutate(
      { id, status, declineReason },
      {
        onSuccess: () => {
          setDeclining(false);
          setReason("");
          refetch(); // the update reply only has ids, so load the full request again
        },
        onError: (e) => setActionError(getErrorMessage(e)),
      },
    );
  };

  const confirmDecline = () => {
    if (!reason.trim()) return setActionError("Tell the person why you are declining.");
    answer(INSPECTION_ACTION.decline, reason);
  };

  let footer: React.ReactNode = undefined;
  if (item && pending) {
    footer = declining ? (
      <View style={{ gap: 8 }}>
        <FormError message={actionError} />
        <PrimaryButton
          label="Confirm decline"
          onPress={confirmDecline}
          loading={update.isPending}
        />
        <Pressable
          style={styles.cancel}
          disabled={update.isPending}
          onPress={() => {
            setDeclining(false);
            setActionError("");
          }}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
      </View>
    ) : (
      <View style={{ gap: 8 }}>
        <FormError message={actionError} />
        <PrimaryButton
          label="Approve request"
          onPress={() => answer(INSPECTION_ACTION.approve)}
          loading={update.isPending}
        />
        <Pressable
          style={styles.declineButton}
          disabled={update.isPending}
          onPress={() => {
            setDeclining(true);
            setActionError("");
          }}
        >
          <Text style={styles.declineButtonText}>Decline</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <InspectionScreen title="Request details" footer={footer}>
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
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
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
                {item.createdAt ? `Received ${formatShortDate(item.createdAt)}` : "Inspection request"}
              </Text>
              <InspectionStatusPill status={item.status} />
            </View>

            {!pending && !!item.declineReason && (
              <View style={styles.reasonBox}>
                <Feather name="alert-circle" size={16} color={t.red} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.reasonTitle}>Reason you gave</Text>
                  <Text style={styles.reasonText}>{item.declineReason}</Text>
                </View>
              </View>
            )}

            <Section title="Property">
              <Text style={styles.propertyTitle}>{property?.title ?? "Property"}</Text>
              <InfoRow icon="map-pin" label="Address" value={placeLine(property)} />
              <InfoRow
                icon="tag"
                label="Rent"
                value={formatNaira(property?.rent) ? `${formatNaira(property?.rent)}/year` : ""}
              />
            </Section>

            <Section title="Preferred time">
              <InfoRow icon="calendar" label="Date" value={formatInspectionDate(item.preferredDate)} />
              <InfoRow icon="clock" label="Time" value={item.preferredTime} />
              <InfoRow icon="message-square" label="Message" value={item.message} />
            </Section>

            {!!inspector && (
              <Section title="Requested by">
                <InfoRow icon="user" label="Name" value={inspector.fullName} />
                <InfoRow
                  icon="phone"
                  label="Phone"
                  value={inspector.phoneNumber ? formatPhoneDisplay(inspector.phoneNumber) : ""}
                  onPress={() =>
                    Linking.openURL(`tel:+234${normalizePhone(inspector.phoneNumber)}`).catch(() => {})
                  }
                />
                <InfoRow
                  icon="mail"
                  label="Email"
                  value={inspector.email}
                  onPress={() => Linking.openURL(`mailto:${inspector.email}`).catch(() => {})}
                />
              </Section>
            )}

            {declining && (
              <View style={{ gap: 8 }}>
                <Text style={styles.reasonLabel}>Reason for declining</Text>
                <TextInput
                  style={styles.input}
                  value={reason}
                  onChangeText={(v) => {
                    setReason(v);
                    setActionError("");
                  }}
                  placeholder="e.g. The property is no longer available on that date"
                  placeholderTextColor={t.placeholder}
                  multiline
                  maxLength={300}
                  textAlignVertical="top"
                  autoFocus
                />
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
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
    reasonBox: {
      flexDirection: "row",
      gap: 10,
      backgroundColor: t.redSoft,
      borderRadius: 16,
      padding: 14,
    },
    reasonTitle: { fontSize: 12.5, fontFamily: "PlusJakartaSans-Bold", color: t.red },
    reasonText: {
      fontSize: 13,
      lineHeight: 19,
      fontFamily: "PlusJakartaSans-Regular",
      color: t.text,
      marginTop: 2,
    },
    reasonLabel: { fontSize: 13, fontFamily: "PlusJakartaSans-Bold", color: t.text },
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
    declineButton: {
      height: 48,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.red,
      alignItems: "center",
      justifyContent: "center",
    },
    declineButtonText: { fontSize: 14, fontFamily: "PlusJakartaSans-SemiBold", color: t.red },
    cancel: { height: 44, alignItems: "center", justifyContent: "center" },
    cancelText: { fontSize: 13.5, fontFamily: "PlusJakartaSans-SemiBold", color: t.muted },
  });