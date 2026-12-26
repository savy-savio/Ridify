import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { agencyApi } from "../agency";
import type { KycExtras } from "../kyc-extras";
import type { SubmitAgencyKycInput } from "../types";

export const agencyKycKey = ["agency", "kyc"] as const;

/** The signed-in job agency's KYC, or null if none was submitted */
export const useAgencyKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: agencyKycKey,
    queryFn: agencyApi.getKyc,
    enabled: hasToken,
  });
};

/** Submit the job agency KYC form (multipart) */
export const useSubmitAgencyKyc = () =>
  useMutation({
    mutationFn: (input: SubmitAgencyKycInput & { extras?: KycExtras }) =>
      agencyApi.submitKyc(input),
    onSuccess: (res) => {
      queryClient.setQueryData(agencyKycKey, res.data);
    },
  });

export type AgencyVerification =
  | "loading" // still checking with the server
  | "error" // could not check
  | "none" // no KYC submitted yet
  | "review" // submitted, waiting for approval
  | "verified"; // approved (kycVerified is true)

/** Where the signed-in job agency stands with KYC */
export const useAgencyVerification = () => {
  const q = useAgencyKyc();
  const status: AgencyVerification = q.isLoading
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