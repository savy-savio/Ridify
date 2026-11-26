import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import {
  artisanApi,
  sortNewestApplications,
  sortNewestMyRequests,
} from "../artisan";
import type {
  CreateServiceRequestInput,
  SubmitArtisanKycInput,
  UpdateApplicationStatusInput,
  UploadArtisanServiceInput,
} from "../types";

export const artisanKycKey = [
  "artisan",
  "kyc",
] as const;

/** The signed-in artisan's KYC, or null if none was submitted */
export const useArtisanKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: artisanKycKey,
    queryFn: artisanApi.getKyc,
    enabled: hasToken,
  });
};

/** Submit the artisan KYC form (multipart) */
export const useSubmitArtisanKyc = () =>
  useMutation({
    mutationFn: (input: SubmitArtisanKycInput) => artisanApi.submitKyc(input),
    onSuccess: (res) => {
      queryClient.setQueryData(artisanKycKey, res.data);
    },
  });

/** Upload a service the signed-in artisan offers (multipart, 1 to 5 photos) */
export const useUploadArtisanService = () =>
  useMutation({
    mutationFn: (input: UploadArtisanServiceInput) =>
      artisanApi.uploadService(input),
  });

/** Where the requests the signed-in USER sent are cached ("all" also covers every single request) */
export const myServiceRequestKeys = {
  all: ["artisan", "myRequests"] as const,
  one: (id: string) => ["artisan", "myRequests", id] as const,
};

/** A client asks an artisan to do a job on a chosen day and time */
export const useCreateServiceRequest = () =>
  useMutation({
    mutationFn: (input: CreateServiceRequestInput) =>
      artisanApi.createApplication(input),
    onSuccess: () => {
      // the new request should show up in "My service requests"
      queryClient.invalidateQueries({ queryKey: myServiceRequestKeys.all });
    },
  });

/** Service requests the signed-in user sent (newest first) */
export const useMyServiceRequests = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: myServiceRequestKeys.all,
    queryFn: async () =>
      sortNewestMyRequests((await artisanApi.getMyRequests()).data ?? []),
    enabled: hasToken,
  });
};

/** One service request the signed-in user sent */
export const useMyServiceRequest = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: myServiceRequestKeys.one(id ?? ""),
    queryFn: async () => (await artisanApi.getMyRequest(id as string)).data,
    enabled: hasToken && !!id,
  });
};

export const artisanApplicationKeys = {
  all: ["artisan", "applications"] as const,
  one: (id: string) => ["artisan", "applications", id] as const,
};

/** Service requests sent to the signed-in artisan (newest first) */
export const useArtisanApplications = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: artisanApplicationKeys.all,
    queryFn: async () =>
      sortNewestApplications((await artisanApi.getApplications()).data ?? []),
    enabled: hasToken,
  });
};

/** One service request sent to the signed-in artisan */
export const useArtisanApplication = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: artisanApplicationKeys.one(id ?? ""),
    queryFn: async () => (await artisanApi.getApplication(id as string)).data,
    enabled: hasToken && !!id,
  });
};

/**
 * The artisan accepts or declines a request.
 * The reply only has the client's id, so the list and the single request are
 * loaded again (the "all" key also covers every single request).
 */
export const useUpdateArtisanApplication = () =>
  useMutation({
    mutationFn: ({ id, ...input }: { id: string } & UpdateApplicationStatusInput) =>
      artisanApi.updateApplication(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: artisanApplicationKeys.all });
    },
  });

export type ArtisanVerification =
  | "loading" // still checking with the server
  | "error" // could not check
  | "none" // no KYC submitted yet
  | "review" // submitted, waiting for approval
  | "verified"; // approved (kycVerified is true)

/** Where the signed-in artisan stands with KYC */
export const useArtisanVerification = () => {
  const q = useArtisanKyc();
  const status: ArtisanVerification = q.isLoading
    ? "loading"
    : q.isError
      ? "error"
      : q.data?.kycVerified
        ? "verified"
        : q.data
          ? "review"
          : "none";
  return { status, kyc: q.data ?? null, refetch: q.refetch };
};