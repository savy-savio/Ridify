import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { InfoRow, PhotoPreview, Section } from "../../../components/admin/rental-bits";
import {
  Avatar,
  Card,
  Confirm,
  DeleteButton,
  F,
  FixedTop,
  Header,
  Pill,
  Screen,
  dateOf,
  useC,
} from "../../../components/admin/ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { getErrorMessage } from "../../../lib/api/client";
import {
  useAdminDeleteRentalKyc,
  useAdminRentalKyc,
  useSetRentalKycVerified,
} from "../../../lib/api/queries/adminRental";
import { asKycOwner, kycOwnerId } from "../../../lib/api/adminRental";
import { RENTAL_AVAILABILITY_OPTIONS } from "../../../lib/api/rental";

const availabilityLabel = (v?: string) =>
  RENTAL_AVAILABILITY_OPTIONS.find((o) => o.api === v)?.label ??
  (v ? v.charAt(0).toUpperCase() + v.slice(1) : "");

/** /admin/rental-kyc/{kycId}: review one owner's KYC, then verify, un-verify or delete it */
export default function AdminRentalKycDetails() {
  const C = useC();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useAdminRentalKyc(id); // GET /api/v1/admin/rentalKyc/{kycId}
  const setVerified = useSetRentalKycVerified(); // PUT /api/v1/admin/updateKyc/{kycId}
  const del = useAdminDeleteRentalKyc(); // DELETE /api/v1/admin/kyc/{kycId}
  const { show: showDialog, dialog } = useAppDialog();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const k = query.data;

  if (!k) {
    return (
      <Screen>
        <FixedTop>
          <Header back title="KYC review" />
        </FixedTop>
        <View style={{ alignItems: "center", padding: 40, gap: 12 }}>
          {query.isLoading ? (
            <ActivityIndicator color={C.orange} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Feather name="alert-circle" size={26} color={C.orange} />
              <Text style={{ fontFamily: F.b, fontSize: 16, color: C.ink, textAlign: "center" }}>
                Couldn’t load this submission
              </Text>
              <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute, textAlign: "center" }}>
                {getErrorMessage(query.error)}
              </Text>
              <Pressable
                onPress={() => query.refetch()}
                style={{ marginTop: 8, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 16, backgroundColor: C.orange }}
              >
                <Text style={{ fontFamily: F.b, fontSize: 13, color: "#fff" }}>Try again</Text>
              </Pressable>
            </>
          )}
        </View>
      </Screen>
    );
  }

  const owner = asKycOwner(k.rentalOwnerId);
  const busy = setVerified.isPending || del.isPending;

  const verify = () =>
    showDialog({
      variant: "info",
      title: "Verify this owner?",
      message: `${k.fullLegalName} will be able to list items for rent. They will be notified.`,
      primaryLabel: "Verify",
      secondaryLabel: "Not yet",
      errorTitle: "Could not verify",
      onPrimary: async () => {
        await setVerified.mutateAsync({ id: k._id, verified: true });
      },
    });

  const unverify = () =>
    showDialog({
      variant: "warning",
      title: "Mark as not verified?",
      message: `${k.fullLegalName} will not be able to post new listings until verified again. They will be notified.`,
      primaryLabel: "Mark not verified",
      primaryDestructive: true,
      secondaryLabel: "Keep verified",
      errorTitle: "Could not update",
      onPrimary: async () => {
        await setVerified.mutateAsync({ id: k._id, verified: false });
      },
    });

  return (
    <Screen>
      <FixedTop>
        <Header back eyebrow="Rental owner" title="KYC review" />
      </FixedTop>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => query.refetch()}
            tintColor={C.orange}
          />
        }
      >
        <Card style={{ padding: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar name={k.fullLegalName} image={k.selfie} size={58} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={{ fontFamily: F.b, fontSize: 18, color: C.ink }}>{k.fullLegalName}</Text>
              <View style={{ flexDirection: "row" }}>
                <Pill
                  tone={k.kycVerified ? "verified" : "pending"}
                  label={k.kycVerified ? "Verified" : "Pending review"}
                />
              </View>
            </View>
          </View>
        </Card>

        <Section icon="image" title="Documents">
          <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
            <PhotoPreview uri={k.identification} label="Identification" />
            <PhotoPreview uri={k.selfie} label="Selfie" />
          </View>
        </Section>

        <Section icon="user" title="Details">
          <InfoRow label="Full legal name" value={k.fullLegalName} />
          <InfoRow label="Phone" value={k.phoneNumber} />
          <InfoRow label="Email" value={k.email} />
          <InfoRow label="City / location" value={k.cityOrLocation} />
          <InfoRow
            label="Years in business"
            value={k.yearsInBusiness === undefined ? "" : `${k.yearsInBusiness}`}
          />
          <InfoRow label="Availability" value={availabilityLabel(k.availability)} />
          <InfoRow label="Submitted" value={dateOf(k.createdAt)} />
        </Section>

        <Section icon="briefcase" title="About their work">
          <Text style={{ fontFamily: F.r, fontSize: 13.5, lineHeight: 21, color: C.ink, marginTop: 4 }}>
            {k.aboutYourWork}
          </Text>
        </Section>

        <Section icon="shield" title="Account">
          <InfoRow label="User ID" value={kycOwnerId(k)} />
          <InfoRow label="Account name" value={owner?.fullName ?? owner?.fullLegalName} />
          <InfoRow label="Account email" value={owner?.email} />
          <InfoRow label="Account phone" value={owner?.phoneNumber} />
          {k.kycVerified && <InfoRow label="Verified on" value={dateOf(k.verifiedAt)} />}
          {k.kycVerified && <InfoRow label="Verified by" value={k.verifiedBy} />}
        </Section>

        {k.kycVerified ? (
          <Pressable
            disabled={busy}
            onPress={unverify}
            style={({ pressed }) => ({
              height: 52,
              borderRadius: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderWidth: 1.5,
              borderColor: C.amber,
              opacity: pressed || busy ? 0.8 : 1,
            })}
          >
            {setVerified.isPending ? (
              <ActivityIndicator color={C.amber} />
            ) : (
              <>
                <Feather name="x-circle" size={17} color={C.amber} />
                <Text style={{ fontFamily: F.b, fontSize: 14.5, color: C.amber }}>Mark as not verified</Text>
              </>
            )}
          </Pressable>
        ) : (
          <Pressable
            disabled={busy}
            onPress={verify}
            style={({ pressed }) => ({
              height: 52,
              borderRadius: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              backgroundColor: C.orange,
              opacity: pressed || busy ? 0.85 : 1,
            })}
          >
            {setVerified.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Feather name="check-circle" size={17} color="#fff" />
                <Text style={{ fontFamily: F.b, fontSize: 14.5, color: "#fff" }}>Verify owner</Text>
              </>
            )}
          </Pressable>
        )}

        <DeleteButton
          label={k.kycVerified ? "Delete verified KYC" : "Reject & delete submission"}
          onPress={() => setConfirmingDelete(true)}
        />
      </ScrollView>

      <Confirm
        visible={confirmingDelete}
        title="Delete this KYC?"
        body={
          k.kycVerified
            ? "This is permanent. The owner is told their KYC could not be verified and can't post listings until they submit a new one."
            : "This is permanent. The owner is told their KYC could not be verified and will need to submit again."
        }
        onCancel={() => setConfirmingDelete(false)}
        onConfirm={async () => {
          await del.mutateAsync(k._id);
          router.back();
        }}
      />
      {dialog}
    </Screen>
  );
}
