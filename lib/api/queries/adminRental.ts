import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { adminRentalApi } from "../adminRental";

const ROOT = ["admin", "rental"] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: ROOT });

/** Every rental on the platform (deleted ones are flagged isDeleted), a page at a time */
export const useAdminRentals = (limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...ROOT, "list", limit],
    queryFn: ({ pageParam }) => adminRentalApi.rentals({ page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken,
  });
};

/** One rental in full. Pass undefined to skip loading. */
export const useAdminRental = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...ROOT, "one", id ?? ""],
    queryFn: () => adminRentalApi.rental(id as string),
    enabled: hasToken && !!id,
  });
};

/** One vendor's active listings (short preview), a page at a time. Pass undefined to skip. */
export const useAdminVendorRentals = (ownerId?: string, limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...ROOT, "vendor", ownerId ?? "", limit],
    queryFn: ({ pageParam }) =>
      adminRentalApi.byVendor(ownerId as string, { page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && !!ownerId,
  });
};

/** KYC submissions waiting for review (all of them, no paging) */
export const useAdminUnverifiedKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...ROOT, "kyc", "unverified"],
    queryFn: () => adminRentalApi.unverifiedKyc(),
    enabled: hasToken,
  });
};

/** Verified KYC submissions, a page at a time */
export const useAdminVerifiedKyc = (limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: [...ROOT, "kyc", "verified", limit],
    queryFn: ({ pageParam }) => adminRentalApi.verifiedKyc({ page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken,
  });
};

/** Every KYC submission (no paging) */
export const useAdminAllKyc = (enabled = true) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...ROOT, "kyc", "all"],
    queryFn: () => adminRentalApi.allKyc(),
    enabled: hasToken && enabled,
  });
};

/** One KYC submission, by the KYC record's own id */
export const useAdminRentalKyc = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: [...ROOT, "kyc", "one", id ?? ""],
    queryFn: () => adminRentalApi.kyc(id as string),
    enabled: hasToken && !!id,
  });
};

/** Soft-delete a rental (with an optional reason) */
export const useAdminDeleteRental = () =>
  useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      adminRentalApi.deleteRental(id, reason),
    onSuccess: () => {
      refresh();
      // renters' lists should drop it too
      queryClient.invalidateQueries({ queryKey: ["rentals"] });
    },
  });

/** Verify (true) or unverify (false) a KYC submission */
export const useSetRentalKycVerified = () =>
  useMutation({
    mutationFn: ({ id, verified }: { id: string; verified: boolean }) =>
      adminRentalApi.setKycVerified(id, verified),
    onSuccess: refresh,
  });

/** Permanently delete a KYC submission */
export const useAdminDeleteRentalKyc = () =>
  useMutation({
    mutationFn: (id: string) => adminRentalApi.deleteKyc(id),
    onSuccess: refresh,
  });
