import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { rentalRequestApi } from "../rentalRequest";
import type {
  CreateRentalRequestInput,
  RentalRequestStatus,
  UpdateRequestStatusInput,
} from "../rentalRequest";

const ROOT = ["rentalRequests"] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: ROOT });

/** Requests I made as a renter, a page at a time (optionally only one status) */
export const useMyRentalRequests = (
  status?: RentalRequestStatus,
  { limit = 20, enabled = true }: { limit?: number; enabled?: boolean } = {},
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...ROOT, "mine", status ?? "all", limit],
    queryFn: ({ pageParam }) => rentalRequestApi.mine({ status, page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && enabled,
  });
};

/** Requests on MY listings (I am the owner), a page at a time. Pass enabled=false to skip. */
export const useReceivedRentalRequests = (
  status?: RentalRequestStatus,
  { limit = 20, enabled = true }: { limit?: number; enabled?: boolean } = {},
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...ROOT, "received", status ?? "all", limit],
    queryFn: ({ pageParam }) =>
      rentalRequestApi.received({ status, page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && enabled,
  });
};

/** One request. role "owner" reads it as the listing's owner, "renter" as the person who asked. */
export const useRentalRequest = (id: string | undefined, role: "owner" | "renter") => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...ROOT, "one", role, id ?? ""],
    queryFn: () =>
      role === "owner"
        ? rentalRequestApi.receivedOne(id as string)
        : rentalRequestApi.mineOne(id as string),
    enabled: hasToken && !!id,
  });
};

/** Ask to rent a listing */
export const useCreateRentalRequest = () =>
  useMutation({
    mutationFn: ({ rentalId, input }: { rentalId: string; input: CreateRentalRequestInput }) =>
      rentalRequestApi.create(rentalId, input),
    onSuccess: refresh,
  });

/** Owner: accept, decline (with a reason), complete or cancel a request */
export const useUpdateRequestStatus = () =>
  useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateRequestStatusInput }) =>
      rentalRequestApi.updateStatus(id, input),
    onSuccess: refresh,
  });
