import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { landlordApi } from "../landlord";
import type { SubmitLandlordKycInput } from "../types";

export const landlordKycKey = ["landlord", "kyc"] as const;

/** The signed-in landlord's KYC, or null if none was submitted */
export const useLandlordKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: landlordKycKey,
    queryFn: landlordApi.getKyc,
    enabled: hasToken,
  });
};

/** Submit the KYC form (multipart) */
export const useSubmitLandlordKyc = () =>
  useMutation({
    mutationFn: (input: SubmitLandlordKycInput) => landlordApi.submitKyc(input),
    onSuccess: (res) => {
      queryClient.setQueryData(landlordKycKey, res.data);
    },
  });

export type LandlordVerification =
  | "loading" // still checking with the server
  | "error" // could not check
  | "none" // no KYC submitted yet
  | "review" // submitted, waiting for approval
  | "verified"; // approved (kycVerified is true)

/** Where the signed-in landlord stands with KYC. Only "verified" may upload properties. */
export const useLandlordVerification = () => {
  const q = useLandlordKyc();
  const status: LandlordVerification = q.isLoading
    ? "loading"
    : q.isError
      ? "error"
      : q.data?.kycVerified
        ? "verified"
        : q.data
          ? "review"
          : "none";
  return { status, refetch: q.refetch };
};