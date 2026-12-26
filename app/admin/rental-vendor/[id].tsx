import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import {
  Card,
  F,
  FixedTop,
  Header,
  Screen,
  State,
  dateOf,
  naira,
  useC,
} from "../../../components/admin/ui";
import { getErrorMessage } from "../../../lib/api/client";
import { useAdminVendorRentals } from "../../../lib/api/queries/adminRental";
import type { VendorRentalPreview } from "../../../lib/api/adminRental";
import { categoryLabel, durationUnit } from "../../../lib/rental-format";

/** /admin/rental-vendor/{ownerUserId}: one vendor's active listings (short preview) */
export default function AdminVendorRentals() {
  const C = useC();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useAdminVendorRentals(id); // GET /api/v1/admin/ByVendoe/{rentalOwnerId}

  const byId = new Map<string, VendorRentalPreview>();
  for (const page of data?.pages ?? []) for (const r of page.data) byId.set(r._id, r);
  const rows = [...byId.values()];
  const total = data?.pages?.[0]?.total ?? rows.length;

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={`${total} active ${total === 1 ? "listing" : "listings"}`}
          title="Owner’s listings"
        />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(r) => r._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching && !isFetchingNextPage}
            onRefresh={() => refetch()}
            tintColor={C.orange}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) fetchNextPage();
        }}
        ListEmptyComponent={
          <State
            loading={isLoading}
            error={isError ? getErrorMessage(error) : ""}
            empty
            emptyText="This owner has no active listings."
            retry={() => refetch()}
          >
            {null}
          </State>
        }
        ListFooterComponent={
          isFetchingNextPage ? <ActivityIndicator color={C.orange} style={{ marginVertical: 16 }} /> : null
        }
        renderItem={({ item: r }) => (
          <Pressable
            onPress={() => router.push(`/admin/rental/${r._id}` as any)}
            style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
          >
            <Card style={{ padding: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {r.itemPhotos?.[0] ? (
                  <Image
                    source={{ uri: r.itemPhotos[0] }}
                    style={{ width: 62, height: 62, borderRadius: 14, backgroundColor: C.chip }}
                    contentFit="cover"
                    transition={150}
                  />
                ) : (
                  <View
                    style={{
                      width: 62,
                      height: 62,
                      borderRadius: 14,
                      backgroundColor: C.orangeSoft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Feather name="package" size={22} color={C.orange} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontFamily: F.b, fontSize: 14.5, color: C.ink }}>
                    {r.itemName}
                  </Text>
                  <Text numberOfLines={1} style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute, marginTop: 2 }}>
                    {categoryLabel(r.category)} · {r.location}
                  </Text>
                  <Text style={{ fontFamily: F.b, fontSize: 13, color: C.ink, marginTop: 6 }}>
                    {naira(r.rentalPrice)}
                    <Text style={{ fontFamily: F.r, color: C.mute }}>/{durationUnit(r.pricingDuration)}</Text>
                    <Text style={{ fontFamily: F.r, fontSize: 11, color: C.mute }}>
                      {"  "}· Posted {dateOf(r.createdAt)}
                    </Text>
                  </Text>
                </View>
                <Feather name="chevron-right" size={18} color={C.mute} />
              </View>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}
