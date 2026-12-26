import { Feather } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { InfoRow, Section } from "../../../components/admin/rental-bits";
import {
  Confirm,
  DeleteButton,
  F,
  FixedTop,
  Header,
  Pill,
  Screen,
  dateOf,
  naira,
  useC,
} from "../../../components/admin/ui";
import { PropertyMediaCarousel } from "../../../components/property/media-carousel";
import { getErrorMessage, isApiError } from "../../../lib/api/client";
import {
  useAdminDeleteRental,
  useAdminRental,
} from "../../../lib/api/queries/adminRental";
import {
  AVAILABLE_FOR_OPTIONS,
  ITEM_CONDITION_OPTIONS,
  PAYMENT_REQUIREMENT_OPTIONS,
  toOptionLabel,
} from "../../../lib/api/rental";
import { allImages, allVideos, playableVideo } from "../../../lib/image";
import {
  availabilityOf,
  categoryLabel,
  durationUnit,
  rentalOwnerIdOf,
  rentalOwnerNameOf,
} from "../../../lib/rental-format";

/** /admin/rental/{rentalId}: the full details of any listing */
export default function AdminRentalDetails() {
  const C = useC();
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useAdminRental(id); // GET /api/v1/admin/rentals/{rentalId}
  const del = useAdminDeleteRental(); // DELETE /api/v1/admin/delete/{rentalId}
  const [confirming, setConfirming] = useState(false);
  const r = query.data;

  const notFound =
    query.isError && isApiError(query.error) && query.error.status === 404;

  if (!r) {
    return (
      <Screen>
        <FixedTop>
          <Header back title="Rental details" />
        </FixedTop>
        <View style={{ alignItems: "center", padding: 40, gap: 12 }}>
          {query.isLoading ? (
            <ActivityIndicator color={C.orange} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Feather name="alert-circle" size={26} color={C.orange} />
              <Text
                style={{
                  fontFamily: F.b,
                  fontSize: 16,
                  color: C.ink,
                  textAlign: "center",
                }}
              >
                {notFound ? "Listing not found" : "Couldn’t load this rental"}
              </Text>
              <Text
                style={{
                  fontFamily: F.r,
                  fontSize: 13,
                  color: C.mute,
                  textAlign: "center",
                }}
              >
                {notFound
                  ? "It may have been deleted."
                  : getErrorMessage(query.error)}
              </Text>
              <Pressable
                onPress={() => (notFound ? router.back() : query.refetch())}
                style={{
                  marginTop: 8,
                  paddingHorizontal: 22,
                  paddingVertical: 11,
                  borderRadius: 16,
                  backgroundColor: C.orange,
                }}
              >
                <Text style={{ fontFamily: F.b, fontSize: 13, color: "#fff" }}>
                  {notFound ? "Go back" : "Try again"}
                </Text>
              </Pressable>
            </>
          )}
        </View>
      </Screen>
    );
  }

  const ownerId = rentalOwnerIdOf(r); // the server may send a plain id or the whole owner
  const ownerName = rentalOwnerNameOf(r);
  const status = availabilityOf(r);
  const tone =
    status.state === "available"
      ? "available"
      : status.state === "upcoming"
        ? "pending"
        : "occupied";

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={categoryLabel(r.category)}
          title="Rental details"
        />
      </FixedTop>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 36, gap: 14 }}
      >
        <View
          style={{
            borderRadius: 22,
            overflow: "hidden",
            backgroundColor: C.chip,
          }}
        >
          <PropertyMediaCarousel
            images={allImages(r.itemPhotos)}
            videos={allVideos(r.video).map(playableVideo)}
            height={240}
            fullscreen
          />
        </View>

        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontFamily: F.b,
                fontSize: 22,
                lineHeight: 29,
                color: C.ink,
              }}
            >
              {r.itemName}
            </Text>
            <Pill
              tone={tone}
              label={status.state === "ended" ? "Ended" : status.label}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Feather name="map-pin" size={13} color={C.orange} />
            <Text style={{ fontFamily: F.r, fontSize: 13, color: C.mute }}>
              {r.location}
            </Text>
          </View>
          <Text style={{ fontFamily: F.b, fontSize: 24, color: C.ink }}>
            {naira(r.rentalPrice)}
            <Text style={{ fontFamily: F.r, fontSize: 14, color: C.mute }}>
              /{durationUnit(r.pricingDuration)}
            </Text>
          </Text>
        </View>

        <Section icon="file-text" title="Description">
          <Text
            style={{
              fontFamily: F.r,
              fontSize: 13.5,
              lineHeight: 21,
              color: C.ink,
              marginTop: 4,
            }}
          >
            {r.description}
          </Text>
        </Section>

        <Section icon="info" title="Rental terms">
          <InfoRow
            label="Condition"
            value={toOptionLabel(ITEM_CONDITION_OPTIONS, r.itemCondition)}
          />
          <InfoRow
            label="Handover"
            value={toOptionLabel(AVAILABLE_FOR_OPTIONS, r.availableFor)}
          />
          <InfoRow
            label="Security deposit"
            value={naira(r.refundableSecurityDeposit)}
          />
          <InfoRow
            label="Payment"
            value={toOptionLabel(
              PAYMENT_REQUIREMENT_OPTIONS,
              r.paymentRequirement,
            )}
          />
          <InfoRow label="Available from" value={dateOf(r.availableFrom)} />
          <InfoRow label="Available until" value={dateOf(r.availableUntil)} />
          <InfoRow label="Requirements" value={r.rentalRequirements} />
          <InfoRow label="Terms" value={r.rentalTerms} />
          <InfoRow label="Posted" value={dateOf(r.createdAt)} />
          <InfoRow label="Last updated" value={dateOf(r.updatedAt)} />
        </Section>

        <Section icon="user" title="Rental owner">
          {!!ownerName && <InfoRow label="Name" value={ownerName} />}
          <InfoRow label="Owner ID" value={ownerId} />
          <Pressable
            onPress={() =>
              router.push(`/admin/rental-vendor/${ownerId}` as any)
            }
            style={({ pressed }) => ({
              marginTop: 10,
              height: 44,
              borderRadius: 14,
              backgroundColor: C.chip,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Feather name="list" size={15} color={C.ink} />
            <Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.ink }}>
              View this owner’s listings
            </Text>
          </Pressable>
        </Section>

        <DeleteButton
          label="Delete this listing"
          onPress={() => setConfirming(true)}
        />
      </ScrollView>

      <Confirm
        visible={confirming}
        title="Delete this listing?"
        body={`“${r.itemName}” will be removed from the app and the owner will be notified. The record and its photos are kept.`}
        askReason
        onCancel={() => setConfirming(false)}
        onConfirm={async (reason) => {
          await del.mutateAsync({ id: r._id, reason });
          router.back();
        }}
      />
    </Screen>
  );
}
