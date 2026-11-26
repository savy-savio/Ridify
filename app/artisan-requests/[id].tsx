import { Feather } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
import { AUTH, FormError, PrimaryButton } from "../../components/auth/auth-ui";
import {
  InfoRow,
  InspectionScreen,
  InspectionStatusPill,
  Section,
  StateBox,
} from "../../components/inspection/inspection-ui";
import { APPLICATION_ACTION, asClient } from "../../lib/api/artisan";
import { getErrorMessage } from "../../lib/api/client";
import { formatInspectionDate, formatShortDate } from "../../lib/api/inspection";
import {
  useArtisanApplication,
  useUpdateArtisanApplication,
} from "../../lib/api/queries/artisan";
import { formatPhoneDisplay, normalizePhone } from "../../lib/format";
import { useTheme, useThemedStyles } from "@/hooks/use-app-theme";
import type { AppTheme } from "@/constants/app-theme";

/** One service request sent to the signed-in artisan: accept it, or decline it with a reason */
export default function ArtisanRequestDetails() {
  const { theme: t } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ id: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { data: item, isLoading, isError, error, refetch, isRefetching } =
    useArtisanApplication(id);
  const update = useUpdateArtisanApplication();

  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState("");

  const client = item ? asClient(item.userId) : null;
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
          // the request is loaded again by the hook, so the new status shows up
        },
        onError: (e) => setActionError(getErrorMessage(e)),
      },
    );
  };

  const confirmDecline = () => {
    if (!reason.trim()) return setActionError("Tell the client why you are declining.");
    answer(APPLICATION_ACTION.decline, reason);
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
          label="Accept request"
          onPress={() => answer(APPLICATION_ACTION.accept)}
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
                {item.createdAt ? `Received ${formatShortDate(item.createdAt)}` : "Service request"}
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

            <Section title="Job request">
              <InfoRow
                icon="calendar"
                label="Preferred date"
                value={formatInspectionDate(item.preferredDate)}
              />
              <InfoRow icon="clock" label="Preferred time" value={item.preferredTime} />
              <InfoRow icon="message-square" label="What they need" value={item.message} />
            </Section>

            {!!client && (
              <Section title="Requested by">
                <InfoRow icon="user" label="Name" value={client.fullName} />
                <InfoRow
                  icon="phone"
                  label="Phone"
                  value={client.phoneNumber ? formatPhoneDisplay(client.phoneNumber) : ""}
                  onPress={() =>
                    Linking.openURL(`tel:+234${normalizePhone(client.phoneNumber)}`).catch(() => {})
                  }
                />
                <InfoRow
                  icon="mail"
                  label="Email"
                  value={client.email}
                  onPress={() => Linking.openURL(`mailto:${client.email}`).catch(() => {})}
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
                  placeholder="e.g. I am fully booked on that date"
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