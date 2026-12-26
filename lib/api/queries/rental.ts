import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { rentalApi, rentalListingApi } from "../rental";
import type { RentalListingInput } from "../rental";
import type { SubmitRentalKycInput } from "../types";

export const rentalKycKey = ["rental", "kyc"] as const;

/** The signed-in rental owner's KYC (null when none was submitted yet) */
export const useRentalKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: rentalKycKey,
    queryFn: rentalApi.getKyc,
    enabled: hasToken,
  });
};

/** Submit the rental KYC form (multipart) */
export const useSubmitRentalKyc = () =>
  useMutation({
    mutationFn: (input: SubmitRentalKycInput) => rentalApi.submitKyc(input),
    onSuccess: (res) => {
      queryClient.setQueryData(rentalKycKey, res.data);
    },
  });


/* ============================ Rental listings ============================ */

const LISTINGS = ["rentals"] as const;
const refreshListings = () => queryClient.invalidateQueries({ queryKey: LISTINGS });

/**
 * Rentals filtered by category and location, a page at a time (newest first).
 * category "all" = every category, cityOrState "all" or undefined = every place.
 */
export const useRentals = (category = "all", cityOrState = "all", limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...LISTINGS, "search", category, cityOrState, limit],
    queryFn: ({ pageParam }) =>
      rentalListingApi.search({ category, cityOrState, page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken,
  });
};

/** One owner's listings, a page at a time. Pass undefined to skip loading. */
export const useOwnerRentals = (ownerId?: string, limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...LISTINGS, "owner", ownerId ?? "", limit],
    queryFn: ({ pageParam }) =>
      rentalListingApi.getByOwner(ownerId as string, { page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && !!ownerId,
  });
};

/** One listing's full details. Pass undefined to skip loading. */
export const useRental = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...LISTINGS, "one", id ?? ""],
    queryFn: () => rentalListingApi.get(id as string),
    enabled: hasToken && !!id,
  });
};

/** Post a new listing (needs the owner role and a verified KYC) */
export const useUploadRental = () =>
  useMutation({
    mutationFn: (input: RentalListingInput) => rentalListingApi.post(input),
    onSuccess: refreshListings,
  });

/** Edit a listing: only the fields in `input` are changed */
export const useUpdateRental = () =>
  useMutation({
    mutationFn: ({ id, input }: { id: string; input: RentalListingInput }) =>
      rentalListingApi.update(id, input),
    onSuccess: refreshListings,
  });

export const useDeleteRental = () =>
  useMutation({
    mutationFn: (id: string) => rentalListingApi.remove(id),
    onSuccess: refreshListings,
  });

export const useArchiveRental = () =>
  useMutation({
    mutationFn: (id: string) => rentalListingApi.archive(id),
    onSuccess: refreshListings,
  });

export const useUnarchiveRental = () =>
  useMutation({
    mutationFn: (id: string) => rentalListingApi.unarchive(id),
    onSuccess: refreshListings,
  });
