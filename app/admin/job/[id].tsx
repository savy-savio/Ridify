import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  Card,
  F,
  Header,
  Pill,
  Screen,
  State,
  dateOf,
  useC,
} from "../../../components/admin/ui";
import { useAppDialog } from "../../../components/ui/app-dialog";
import { JOB_STATUS } from "../../../lib/api/admin";
import type { AdminJob } from "../../../lib/api/admin";
import { getErrorMessage } from "../../../lib/api/client";
import {
  useAdminJob,
  useAdminJobsByPoster,
  useChangeJobStatus,
  useDeleteJob,
} from "../../../lib/api/queries/adminJobs";
import { useAdmin } from "../../../store/admin-store";

/** A titled box of text */
function TextCard({ icon, label, value }: { icon: any; label: string; value?: string }) {
  const C = useC();
  if (!value) return null;
  return (
    <Card style={{ padding: 14, gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: C.orangeSoft, alignItems: "center", justifyContent: "center" }}>
          <Feather name={icon} size={14} color={C.orange} />
        </View>
        <Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.mute }}>{label}</Text>
      </View>
      <Text selectable style={{ fontFamily: F.r, fontSize: 13.5, lineHeight: 20, color: C.ink }}>
        {value}
      </Text>
    </Card>
  );
}

export default function JobDetails() {
  const C = useC();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: job, isLoading, isError, error, refetch, isRefetching } = useAdminJob(id);

  // the jobs this poster has posted, a page at a time (the one on screen is left out of the list)
  const more = useAdminJobsByPoster(job?.posterId);
  const byId = new Map<string, AdminJob>();
  for (const page of more.data?.pages ?? []) for (const j of page.jobs) byId.set(j.id, j);
  const others = [...byId.values()].filter((j) => j.id !== id);
  const postedTotal = more.data?.pages?.[0]?.total ?? 0;

  // if the poster is one of the loaded accounts, we can open their profile
  const users = useAdmin((s) => s.users) ?? [];
  const poster = job ? users.find((u) => u.id === job.posterId) : undefined;

  // pop-up used to confirm closing, reopening or deleting this job
  const { show: showDialog, dialog } = useAppDialog();
  const changeStatus = useChangeJobStatus();
  const removeJob = useDeleteJob();
  const busy = changeStatus.isPending || removeJob.isPending;
  const closed = String(job?.status ?? "").toLowerCase() === JOB_STATUS.closed;

  const askStatus = () => {
    if (!job) return;
    const next = closed ? JOB_STATUS.open : JOB_STATUS.closed;
    showDialog({
      variant: "warning",
      title: closed ? "Reopen this job?" : "Close this job?",
      message: closed
        ? `“${job.title || "This job"}” will be open again.`
        : `“${job.title || "This job"}” will be marked as closed.`,
      primaryLabel: closed ? "Reopen" : "Close job",
      errorTitle: "Could not update the job",
      // returns the promise: the button shows a spinner until the server answers
      onPrimary: async () => {
        await changeStatus.mutateAsync({ id: job.id, status: next });
      },
      secondaryLabel: "Cancel",
    });
  };

  const askDelete = () => {
    if (!job) return;
    showDialog({
      variant: "warning",
      title: "Delete this job?",
      message: `“${job.title || "This job"}” will be permanently removed. This action cannot be undone.`,
      primaryLabel: "Delete",
      primaryDestructive: true,
      errorTitle: "Could not delete the job",
      // the button shows a spinner until the server answers, then we leave this page
      onPrimary: async () => {
        await removeJob.mutateAsync(job.id);
        router.back();
      },
      secondaryLabel: "Cancel",
    });
  };

  const reload = () => {
    refetch();
    if (job?.posterId) more.refetch();
  };

  return (
    <Screen>
      <Header back eyebrow="Job posting" title="Job details" />

      {!job ? (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={C.orange} />}
        >
          <State
            loading={isLoading}
            error={isError ? getErrorMessage(error) : ""}
            empty
            emptyText="This job no longer exists."
            retry={() => refetch()}
            children={null}
          />
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 30, gap: 14 }}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={reload} tintColor={C.orange} />}
        >
          {/* Summary */}
          <View style={{ backgroundColor: C.navy, borderRadius: 24, padding: 22, alignItems: "center", gap: 8 }}>
            <View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.orange, alignItems: "center", justifyContent: "center" }}>
              <Feather name="briefcase" size={24} color="#FFFFFF" />
            </View>
            <Text style={{ fontFamily: F.b, fontSize: 18, color: "#FFFFFF", textAlign: "center", marginTop: 4 }}>
              {job.title || "Untitled job"}
            </Text>
            <Text style={{ fontFamily: F.r, fontSize: 11.5, color: "rgba(255,255,255,0.7)" }}>
              Posted {dateOf(job.createdAt)}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
              {!!job.status && (
                <Pill tone={closed ? "occupied" : "available"} label={job.status} />
              )}
              {!!job.experience && (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.14)", paddingHorizontal: 12, height: 26, borderRadius: 13 }}>
                  <Feather name="award" size={12} color="#FFFFFF" />
                  <Text style={{ fontFamily: F.s, fontSize: 11.5, color: "#FFFFFF" }}>{job.experience} experience</Text>
                </View>
              )}
            </View>
          </View>

          {/* Job picture (only when the job has one) */}
          {!!job.image && (
            <Image
              source={{ uri: job.image }}
              style={{ width: "100%", height: 260, borderRadius: 24, backgroundColor: C.chip }}
              contentFit="contain"
              transition={200}
            />
          )}

          <TextCard icon="info" label="About the job" value={job.about} />
          <TextCard icon="align-left" label="Description" value={job.description} />
          <TextCard icon="book-open" label="Qualification" value={job.qualification} />

          {/* Poster + ids */}
          <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>Posted by</Text>
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" }}>
                <Feather name="user" size={16} color={C.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.mute }}>
                  {poster ? poster.name : "Account ID"}
                </Text>
                <Text selectable style={{ fontFamily: poster ? F.s : "Courier", fontSize: 12.5, color: C.ink }}>
                  {poster ? poster.email || poster.id : job.posterId || "—"}
                </Text>
              </View>
              {!!poster && (
                <Pressable hitSlop={8} onPress={() => router.push(`/admin/user/${poster.id}` as any)}>
                  <Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.orange }}>View</Text>
                </Pressable>
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderTopWidth: 1, borderColor: C.line }}>
              <View style={{ width: 36, height: 36, borderRadius: 11, backgroundColor: C.chip, alignItems: "center", justifyContent: "center" }}>
                <Feather name="hash" size={16} color={C.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.r, fontSize: 10.5, color: C.mute }}>Job ID</Text>
                <Text selectable style={{ fontFamily: "Courier", fontSize: 12.5, color: C.ink }}>{job.id}</Text>
              </View>
            </View>
          </Card>

          {/* Admin actions */}
          <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>Manage this job</Text>
          <View style={{ gap: 10 }}>
            <Pressable
              disabled={busy}
              onPress={askStatus}
              style={({ pressed }) => ({
                height: 50,
                borderRadius: 25,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                backgroundColor: C.chip,
                borderWidth: 1,
                borderColor: C.line,
                opacity: busy ? 0.6 : pressed ? 0.9 : 1,
              })}
            >
              <Feather name={closed ? "unlock" : "lock"} size={16} color={C.ink} />
              <Text style={{ fontFamily: F.s, fontSize: 13.5, color: C.ink }}>
                {closed ? "Reopen job" : "Close job"}
              </Text>
            </Pressable>

            <Pressable
              disabled={busy}
              onPress={askDelete}
              style={({ pressed }) => ({
                height: 50,
                borderRadius: 25,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                backgroundColor: C.redSoft,
                opacity: busy ? 0.6 : pressed ? 0.9 : 1,
              })}
            >
              <Feather name="trash-2" size={16} color={C.red} />
              <Text style={{ fontFamily: F.s, fontSize: 13.5, color: C.red }}>Delete job</Text>
            </Pressable>
          </View>

          {/* Other jobs by the same poster */}
          {!!job.posterId && (
            <>
              <Text style={{ fontFamily: F.m, fontSize: 15, color: C.ink, marginTop: 6 }}>
                More jobs by this poster{postedTotal > 0 ? ` (${postedTotal} in total)` : ""}
              </Text>

              {more.isLoading ? (
                <ActivityIndicator color={C.orange} style={{ marginVertical: 12 }} />
              ) : more.isError && others.length === 0 ? (
                <View style={{ alignItems: "flex-start", gap: 8 }}>
                  <Text style={{ fontFamily: F.r, fontSize: 12.5, color: C.mute }}>
                    {getErrorMessage(more.error)}
                  </Text>
                  <Pressable onPress={() => more.refetch()}>
                    <Text style={{ fontFamily: F.s, fontSize: 12.5, color: C.orange }}>Try again</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  {others.length === 0 && !more.hasNextPage && (
                    <Text style={{ fontFamily: F.r, fontSize: 12.5, color: C.mute }}>
                      This is the only job this poster has posted.
                    </Text>
                  )}

                  {others.map((j) => (
                    <Pressable
                      key={j.id}
                      onPress={() => router.push(`/admin/job/${j.id}` as any)}
                      style={({ pressed }) => ({ opacity: pressed ? 0.92 : 1 })}
                    >
                      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.orangeSoft, alignItems: "center", justifyContent: "center" }}>
                          <Feather name="briefcase" size={17} color={C.orange} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={{ fontFamily: F.s, fontSize: 13.5, color: C.ink }}>
                            {j.title || "Untitled job"}
                          </Text>
                          <Text style={{ fontFamily: F.r, fontSize: 11.5, color: C.mute, marginTop: 2 }}>
                            Posted {dateOf(j.createdAt)}
                            {j.experience ? ` · ${j.experience}` : ""}
                          </Text>
                        </View>
                        <Feather name="chevron-right" size={18} color={C.mute} />
                      </Card>
                    </Pressable>
                  ))}

                  {more.hasNextPage && (
                    <Pressable
                      disabled={more.isFetchingNextPage}
                      onPress={() => more.fetchNextPage()}
                      style={({ pressed }) => ({
                        height: 46,
                        borderRadius: 14,
                        backgroundColor: C.chip,
                        borderWidth: 1,
                        borderColor: C.line,
                        alignItems: "center",
                        justifyContent: "center",
                        opacity: pressed ? 0.9 : 1,
                      })}
                    >
                      {more.isFetchingNextPage ? (
                        <ActivityIndicator color={C.orange} />
                      ) : (
                        <Text style={{ fontFamily: F.s, fontSize: 13, color: C.ink }}>Show more</Text>
                      )}
                    </Pressable>
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
      {dialog}
    </Screen>
  );
}