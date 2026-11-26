import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useState } from "react";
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
  State,
  dateOf,
  useC,
} from "../../components/admin/ui";
import type { AdminJob } from "../../lib/api/admin";
import { getErrorMessage } from "../../lib/api/client";
import { useAdminJobs } from "../../lib/api/queries/adminJobs";

/** One job in the list. Tap it to open the full details. */
function JobCard({ job }: { job: AdminJob }) {
  const C = useC();
  const closed = String(job.status ?? "").toLowerCase() === "closed";

  return (
    <Pressable
      onPress={() => router.push(`/admin/job/${job.id}` as any)}
      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
    >
      <Card style={{ padding: 14, gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {job.image ? (
            <Image
              source={{ uri: job.image }}
              style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.chip }}
              contentFit="contain"
              transition={150}
            />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.orangeSoft, alignItems: "center", justifyContent: "center" }}>
              <Feather name="briefcase" size={19} color={C.orange} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: F.b, fontSize: 14.5, color: C.ink }}>
              {job.title || "Untitled job"}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5, marginTop: 3 }}>
              <Feather name="clock" size={11} color={C.mute} />
              <Text style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute }}>
                Posted {dateOf(job.createdAt)}
              </Text>
            </View>
          </View>
          {!!job.status && (
            <Pill tone={closed ? "occupied" : "available"} label={job.status} />
          )}
          <Feather name="chevron-right" size={18} color={C.mute} />
        </View>

        {!!job.experience && (
          <View style={{ flexDirection: "row" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.chip, paddingHorizontal: 10, height: 26, borderRadius: 13 }}>
              <Feather name="award" size={12} color={C.orange} />
              <Text style={{ fontFamily: F.s, fontSize: 11, color: C.ink }}>{job.experience}</Text>
            </View>
          </View>
        )}

        {!!job.about && (
          <Text numberOfLines={2} style={{ fontFamily: F.r, fontSize: 12.5, lineHeight: 18, color: C.mute }}>
            {job.about}
          </Text>
        )}
      </Card>
    </Pressable>
  );
}

export default function JobsScreen() {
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
  } = useAdminJobs();
  const [q, setQ] = useState("");

  // join every loaded page, one entry per job id
  const byId = new Map<string, AdminJob>();
  for (const page of data?.pages ?? []) for (const j of page.jobs) byId.set(j.id, j);
  const all = [...byId.values()];
  const total = data?.pages?.[0]?.total ?? all.length;

  const needle = q.trim().toLowerCase();
  const rows = all.filter((j) =>
    `${j.title} ${j.about} ${j.qualification} ${j.experience} ${j.status ?? ""} ${j.posterId}`
      .toLowerCase()
      .includes(needle),
  );

  return (
    <Screen>
      <FixedTop>
        <Header
          back
          eyebrow={`${total} ${total === 1 ? "job" : "jobs"} posted`}
          title="Jobs"
        />
        <Search value={q} onChange={setQ} placeholder="Search title, status or poster ID" />
      </FixedTop>

      <FlatList
        data={rows}
        keyExtractor={(j) => j.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 14 }}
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
            emptyText={q ? "No jobs match your search." : "No jobs have been posted yet."}
            retry={() => refetch()}
            children={null}
          />
        }
        ListFooterComponent={
          isFetchingNextPage ? <ActivityIndicator color={C.orange} style={{ marginVertical: 16 }} /> : null
        }
        renderItem={({ item }) => <JobCard job={item} />}
      />
    </Screen>
  );
}