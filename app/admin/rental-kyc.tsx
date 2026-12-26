import { Feather } from "@expo/vector-icons";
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
  Avatar,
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
  useC,
} from "../../components/admin/ui";
import type { AdminRentalKyc } from "../../lib/api/adminRental";
import { getErrorMessage } from "../../lib/api/client";
import {
  useAdminAllKyc,
  useAdminUnverifiedKyc,
  useAdminVerifiedKyc,
} from "../../lib/api/queries/adminRental";

type Tab = "pending" | "verified" | "all";

/** Joins lists and drops repeats (the same submission can come from two endpoints) */
const mergeById = (...lists: AdminRentalKyc[][]) => {
  const byId = new Map<string, AdminRentalKyc>();
  for (const list of lists)
    for (const k of list) if (k?._id) byId.set(k._id, k);
  return [...byId.values()].sort(
    (a, b) =>
      new Date(b.createdAt ?? 0).getTime() -
      new Date(a.createdAt ?? 0).getTime(),
  );
};

function KycRow({ k }: { k: AdminRentalKyc }) {
  const C = useC();
  return (
    <Pressable
      onPress={() => router.push(`/admin/rental-kyc/${k._id}` as any)}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      <Card style={{ padding: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={k.fullLegalName} image={k.selfie} size={46} />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{ fontFamily: F.b, fontSize: 14.5, color: C.ink }}
            >
              {k.fullLegalName}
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
              {k.email}
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
                marginTop: 5,
              }}
            >
              <Feather name="map-pin" size={11} color={C.mute} />
              <Text
                numberOfLines={1}
                style={{ fontFamily: F.r, fontSize: 11, color: C.mute }}
              >
                {k.cityOrLocation} · Submitted {dateOf(k.createdAt)}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", gap: 8 }}>
            <Pill
              tone={k.kycVerified ? "verified" : "pending"}
              label={k.kycVerified ? "Verified" : "Pending"}
            />
            <Feather name="chevron-right" size={18} color={C.mute} />
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

/** Rental-owner KYC: review what is waiting, and see who is already verified */
export default function AdminRentalKycScreen() {
  const C = useC();
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");

  const pending = useAdminUnverifiedKyc(); // GET /api/v1/admin/unverified
  const verified = useAdminVerifiedKyc(); // GET /api/v1/admin/verified
  const everyone = useAdminAllKyc(true); // GET /api/v1/admin/allRentalKyc (always loaded, so nothing is missed)

  // Every list is built from BOTH sources, so a submission always shows up
  // even if one of the endpoints is slow or sends it in a different list.
  const allRows = useMemo(() => {
    const fromVerifiedPages = (verified.data?.pages ?? []).flatMap(
      (p) => p.data,
    );
    return mergeById(
      pending.data ?? [],
      fromVerifiedPages,
      everyone.data ?? [],
    );
  }, [pending.data, verified.data, everyone.data]);
  const pendingRows = useMemo(
    () => allRows.filter((k) => !k.kycVerified),
    [allRows],
  );
  const verifiedRows = useMemo(
    () => allRows.filter((k) => k.kycVerified),
    [allRows],
  );
  const verifiedTotal = verifiedRows.length;

  const active =
    tab === "all" ? everyone : tab === "pending" ? pending : verified;
  const source =
    tab === "pending"
      ? pendingRows
      : tab === "verified"
        ? verifiedRows
        : allRows;

  const needle = q.trim().toLowerCase();
  const rows = source.filter((k) =>
    `${k.fullLegalName} ${k.email} ${k.phoneNumber} ${k.cityOrLocation}`
      .toLowerCase()
      .includes(needle),
  );

  const refreshing =
    active.isRefetching &&
    !("isFetchingNextPage" in active && active.isFetchingNextPage);
  const fetchingMore = tab === "verified" && verified.isFetchingNextPage;

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={`${pendingRows.length} waiting for review`}
          title="Rental owner KYC"
        />
        <Search
          value={q}
          onChange={setQ}
          placeholder="Search name, email, phone or city"
        />
        <Segments
          value={tab}
          onChange={(k) => setTab(k as Tab)}
          items={[
            { key: "pending", label: "Pending", count: pendingRows.length },
            { key: "verified", label: "Verified", count: verifiedTotal },
            { key: "all", label: "All", count: allRows.length },
          ]}
        />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(k) => k._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 28,
          gap: 12,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => active.refetch()}
            tintColor={C.orange}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (
            tab === "verified" &&
            verified.hasNextPage &&
            !verified.isFetchingNextPage
          ) {
            verified.fetchNextPage();
          }
        }}
        ListEmptyComponent={
          <State
            loading={active.isLoading || everyone.isLoading}
            error={
              active.isError && everyone.isError
                ? getErrorMessage(everyone.error)
                : ""
            }
            empty
            emptyText={
              q
                ? "No submissions match your search."
                : tab === "pending"
                  ? "Nothing is waiting for review."
                  : "No submissions here yet."
            }
            retry={() => active.refetch()}
          >
            {null}
          </State>
        }
        ListFooterComponent={
          fetchingMore ? (
            <ActivityIndicator
              color={C.orange}
              style={{ marginVertical: 16 }}
            />
          ) : null
        }
        renderItem={({ item }) => <KycRow k={item} />}
      />
    </Screen>
  );
}
