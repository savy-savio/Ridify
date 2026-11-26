import {
  useInfiniteQuery,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { adminApi } from "../admin";

export const adminJobKeys = {
  all: ["admin", "jobs"] as const,
  list: (limit: number) => ["admin", "jobs", "list", limit] as const,
  one: (id: string) => ["admin", "jobs", "one", id] as const,
  byPoster: (posterId: string, limit: number) =>
    ["admin", "jobs", "poster", posterId, limit] as const,
};

/**
 * Every job on the platform, loaded a page at a time.
 * Use data.pages for the rows, fetchNextPage() / hasNextPage for "load more".
 */
export const useAdminJobs = (limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: adminJobKeys.list(limit),
    queryFn: ({ pageParam }) => adminApi.jobs({ page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken,
  });
};

/** One job, by id */
export const useAdminJob = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: adminJobKeys.one(id ?? ""),
    queryFn: () => adminApi.job(id as string),
    enabled: hasToken && !!id,
  });
};

/**
 * The jobs one poster has posted, loaded a page at a time.
 * Pass undefined to skip loading.
 */
export const useAdminJobsByPoster = (posterId?: string, limit = 10) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: adminJobKeys.byPoster(posterId ?? "", limit),
    queryFn: ({ pageParam }) =>
      adminApi.jobsByPoster(posterId as string, { page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && !!posterId,
  });
};

/** Close or reopen a job. The list, the single job and the poster's list are loaded again. */
export const useChangeJobStatus = () =>
  useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      adminApi.setJobStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminJobKeys.all });
    },
  });

/**
 * Delete a job. The lists are loaded again, but not the deleted job itself
 * (that would only bring back a "not found" while the screen is closing).
 */
export const useDeleteJob = () =>
  useMutation({
    mutationFn: (id: string) => adminApi.deleteJob(id),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: adminJobKeys.all,
        predicate: (q) => q.queryKey[2] !== "one",
      });
    },
  });