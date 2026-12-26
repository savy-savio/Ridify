import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type {
  Listing,
  ListingStatus,
} from "../../../app/context/listingscontext";
import { useAuthStore } from "../../../store/auth-store";
import { useUserStore } from "../../../store/user-store";
import { queryClient } from "../../query-client";
import { userIdFromToken } from "../../token-user-id";
import { isApiError } from "../client";
import { jobApi, type JobDetailResponse } from "../job";
import type {
  ApplyJobRequest,
  JobApplicantsResponse,
  JobPost,
  JobStatus,
  MyApplicationsResponse,
  MyJobsResponse,
  PostJobRequest,
  SingleApplicationResponse,
} from "../types";

export const myJobsKey = ["jobs", "mine"] as const;
export const myApplicationsKey = ["jobs", "applications"] as const;

/** The jobs the signed-in user posted (GET /api/v1/hr/allJobs) */
/** Who posted a job: posterId is the id text, or { _id, fullName } */
const posterIdOf = (job: JobPost): string => {
  const p = job.posterId as unknown;
  if (typeof p === "string") return p;
  return (p as { _id?: string } | null)?._id ?? "";
};

export const useMyJobs = () => {
  const token = useAuthStore((s) => s.token);
  const profileId = useUserStore((s) => s.profile?.id);
  const myId = profileId || userIdFromToken(token);

  // the server's allJobs call sends every employer's jobs: keep only the ones I posted
  const onlyMine = useCallback(
    (res: MyJobsResponse): MyJobsResponse => {
      const mine = (res.data ?? []).filter(
        (job) => !!myId && posterIdOf(job) === myId,
      );
      return { ...res, data: mine, count: mine.length };
    },
    [myId],
  );

  return useQuery({
    queryKey: myJobsKey,
    queryFn: jobApi.getMyJobs,
    enabled: !!token,
    select: onlyMine,
  });
};

export const allJobsKey = ["jobs", "all"] as const;

/** Every job posted by employers (GET /api/v1/hr/allJobs) */
export const useAllJobs = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<MyJobsResponse>({
    queryKey: allJobsKey,
    queryFn: async () => {
      try {
        return await jobApi.getAllJobs();
      } catch (e) {
        // no jobs yet is not an error
        if (isApiError(e) && e.status === 404)
          return { message: "", count: 0, data: [] };
        throw e;
      }
    },
    enabled: hasToken,
  });
};

/** One job (GET /api/v1/hr/getByJobId/{jobId}) */
export const useOneJob = (jobId?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<JobDetailResponse>({
    queryKey: ["jobs", "one", jobId] as const,
    queryFn: () => jobApi.getOneJob(jobId as string),
    enabled: hasToken && !!jobId,
  });
};

/** Post a job (hiring vacancy). Use it like: await postJob.mutateAsync(body) */
export const usePostJob = () =>
  useMutation({
    mutationFn: (input: PostJobRequest) => jobApi.postJob(input),
    onSuccess: (res) => {
      // show the new job straight away, then let the server list confirm it
      queryClient.setQueryData<MyJobsResponse>(myJobsKey, (old) => ({
        message: old?.message ?? res.message,
        count: (old?.count ?? 0) + 1,
        data: [res.data, ...(old?.data ?? [])],
      }));
      queryClient.invalidateQueries({ queryKey: myJobsKey });
    },
  });

/** Open, pause, fill, close or archive a job (PATCH /api/v1/job/changeStatus/{jobId}) */
export const useChangeJobStatus = () =>
  useMutation({
    mutationFn: ({ jobId, status }: { jobId: string; status: JobStatus }) =>
      jobApi.changeStatus(jobId, status),
    onSuccess: (res) => {
      // update the saved list from the response, so the job moves to its new tab
      queryClient.setQueryData<MyJobsResponse>(myJobsKey, (old) =>
        old
          ? {
              ...old,
              data: old.data.map((job) =>
                job._id === res.data._id
                  ? {
                      ...job,
                      status: res.data.status,
                      updatedAt: res.data.updatedAt,
                    }
                  : job,
              ),
            }
          : old,
      );
    },
  });

/** The jobs the signed-in user applied for (GET /api/v1/job/allJobsByApplicant) */
export const useMyApplications = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<MyApplicationsResponse>({
    queryKey: myApplicationsKey,
    queryFn: jobApi.getMyApplications,
    enabled: hasToken,
  });
};

/** The people who applied for one of your jobs (GET /api/v1/job/getByJobId/{jobId}) */
export const useJobApplicants = (jobId?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<JobApplicantsResponse>({
    queryKey: ["jobs", "applicants", jobId] as const,
    queryFn: () => jobApi.getJobApplicants(jobId as string),
    enabled: hasToken && !!jobId,
  });
};

/** One application, for the applicant or the job's poster (GET /api/v1/job/singleApplication/{applicationId}) */
export const useApplication = (applicationId?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery<SingleApplicationResponse>({
    queryKey: ["jobs", "application", applicationId] as const,
    queryFn: () => jobApi.getApplication(applicationId as string),
    enabled: hasToken && !!applicationId,
  });
};

/** Apply for a job (POST /api/v1/job/applyJob/{jobId}). Use it like: await applyJob.mutateAsync({ jobId, ...body }) */
export const useApplyJob = () =>
  useMutation({
    mutationFn: ({ jobId, ...input }: ApplyJobRequest & { jobId: string }) =>
      jobApi.applyJob(jobId, input),
    onSuccess: () => {
      // the new application should show in "My applications"
      queryClient.invalidateQueries({ queryKey: myApplicationsKey });
    },
  });

/** Delete a job (DELETE /api/v1/job/deleteJob/{jobId}) */
export const useDeleteJob = () =>
  useMutation({
    mutationFn: (jobId: string) => jobApi.deleteJob(jobId),
    onSuccess: (res, jobId) => {
      // take the job out of the saved list straight away
      const deletedId = res.data?._id ?? jobId;
      queryClient.setQueryData<MyJobsResponse>(myJobsKey, (old) =>
        old
          ? {
              ...old,
              count: Math.max(0, old.count - 1),
              data: old.data.filter((job) => job._id !== deletedId),
            }
          : old,
      );
      // then let the server list confirm it
      queryClient.invalidateQueries({ queryKey: myJobsKey });
    },
  });

const LISTING_STATUSES: ListingStatus[] = [
  "open",
  "paused",
  "filled",
  "closed",
  "archived",
];

const toListingStatus = (status?: string): ListingStatus => {
  const value = (status ?? "").toLowerCase() as ListingStatus;
  return LISTING_STATUSES.includes(value) ? value : "open";
};

/** Turns a job from the server into the shape the listing screens already use */
export const jobToListing = (job: JobPost, posterName: string): Listing => ({
  id: job._id,
  title: job.jobTitle,
  category: "Job",
  listingType: "vacancy",
  engagement: "Vacancy",
  // aboutJob and description are often the same text, and the list may omit fields
  description: [
    ...new Set([job.aboutJob, job.description]),
    job.qualification && `Qualification: ${job.qualification}`,
    job.experience && `Experience: ${job.experience}`,
  ]
    .filter(Boolean)
    .join("\n\n"),
  area: "",
  city: "—",
  rate: "",
  rateUnit: "",
  included: [],
  photos: job.image ? [job.image] : [],
  clientName: "",
  poster: { name: posterName, role: "Agent", verified: false },
  status: toListingStatus(job.status),
  applicants: 0,
  createdAt: new Date(job.createdAt).getTime() || Date.now(),
  fromServer: true,
});

/** The signed-in user's server jobs as listings, newest first */
export const useServerListings = () => {
  const q = useMyJobs();
  const posterName = useUserStore((s) => s.profile?.fullName) || "You";
  const listings = useMemo(
    () =>
      (q.data?.data ?? [])
        .map((job) => jobToListing(job, posterName))
        .sort((a, b) => b.createdAt - a.createdAt),
    [q.data, posterName],
  );
  return {
    listings,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
    refetch: q.refetch,
    isRefetching: q.isRefetching,
  };
};
