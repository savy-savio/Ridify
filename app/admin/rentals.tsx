import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import {
  Card,
  F,
  FixedTop,
  Header,
  Pill,
  Screen,
  Search,
  Segments,
  State,
  dateOf,
  naira,
  useC,
} from "../../components/admin/ui";
import type { AdminRental } from "../../lib/api/adminRental";
import { getErrorMessage } from "../../lib/api/client";
import { useAdminRentals } from "../../lib/api/queries/adminRental";
import {
  availabilityOf,
  categoryLabel,
  durationUnit,
  rentalOwnerIdOf,
  rentalOwnerNameOf,
} from "../../lib/rental-format";

type Filter = "all" | "active" | "deleted";

/** One rental in the list. Tap it to open the full details (deleted ones can't be opened). */
function RentalRow({ r }: { r: AdminRental }) {
  const C = useC();
  const photo = r.itemPhotos?.[0];
  const status = availabilityOf(r);
  const tone = r.isDeleted
    ? "occupied"
    : status.state === "available"
      ? "available"
      : status.state === "upcoming"
        ? "pending"
        : "occupied";
  const label = r.isDeleted
    ? "Deleted"
    : status.state === "ended"
      ? "Ended"
      : status.label;

  return (
    <Pressable
      disabled={!!r.isDeleted}
      onPress={() => router.push(`/admin/rental/${r._id}` as any)}
      style={({ pressed }) => ({
        opacity: r.isDeleted ? 0.6 : pressed ? 0.92 : 1,
      })}
    >
      <Card style={{ padding: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {photo ? (
            <Image
              source={{ uri: photo }}
              style={{
                width: 62,
                height: 62,
                borderRadius: 14,
                backgroundColor: C.chip,
              }}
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
            <Text
              numberOfLines={1}
              style={{ fontFamily: F.b, fontSize: 14.5, color: C.ink }}
            >
              {r.itemName}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: F.r,
                fontSize: 11.5,
                color: C.mute,
                marginTop: 2,
              }}
            >
              {categoryLabel(r.category)} · {r.location}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginTop: 6,
              }}
            >
              <Text style={{ fontFamily: F.b, fontSize: 13, color: C.ink }}>
                {naira(r.rentalPrice)}
                <Text style={{ fontFamily: F.r, color: C.mute }}>
                  /{durationUnit(r.pricingDuration)}
                </Text>
              </Text>
              <Text style={{ fontFamily: F.r, fontSize: 11, color: C.mute }}>
                · Posted {dateOf(r.createdAt)}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", gap: 8 }}>
            <Pill tone={tone} label={label} />
            {!r.isDeleted && (
              <Feather name="chevron-right" size={18} color={C.mute} />
            )}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

export default function AdminRentalsScreen() {
  const C = useC();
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
  } = useAdminRentals();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  // join every loaded page, one entry per rental id
  const all = useMemo(() => {
    const byId = new Map<string, AdminRental>();
    for (const page of data?.pages ?? [])
      for (const r of page.data) byId.set(r._id, r);
    return [...byId.values()];
  }, [data]);
  const total = data?.pages?.[0]?.total ?? all.length;

  const deleted = all.filter((r) => r.isDeleted).length;
  const needle = q.trim().toLowerCase();
  const rows = all.filter((r) => {
    if (filter === "active" && r.isDeleted) return false;
    if (filter === "deleted" && !r.isDeleted) return false;
    return `${r.itemName} ${r.category} ${r.location} ${rentalOwnerIdOf(r)} ${rentalOwnerNameOf(r)}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={`${total} ${total === 1 ? "listing" : "listings"} on the platform`}
          title="Rentals"
        />
        <Search
          value={q}
          onChange={setQ}
          placeholder="Search name, category, place or owner ID"
        />
        <Segments
          value={filter}
          onChange={(k) => setFilter(k as Filter)}
          items={[
            { key: "all", label: "All", count: all.length },
            { key: "active", label: "Active", count: all.length - deleted },
            { key: "deleted", label: "Deleted", count: deleted },
          ]}
        />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(r) => r._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 28,
          gap: 12,
        }}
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
            emptyText={
              q || filter !== "all"
                ? "No rentals match."
                : "No rentals have been posted yet."
            }
            retry={() => refetch()}
          >
            {null}
          </State>
        }
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator
              color={C.orange}
              style={{ marginVertical: 16 }}
            />
          ) : null
        }
        renderItem={({ item }) => <RentalRow r={item} />}
      />
    </Screen>
  );
}
