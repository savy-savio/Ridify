import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { queryClient } from "../../query-client";
import { employerApi } from "../employer";
import type { SubmitEmployerKycInput } from "../types";

export const employerKycKey = ["employer", "kyc"] as const;

/** The signed-in employer's KYC, or null if none was submitted */
export const useEmployerKyc = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: employerKycKey,
    queryFn: employerApi.getKyc,
    enabled: hasToken,
  });
};

/** Submit the employer KYC form (multipart) */
export const useSubmitEmployerKyc = () =>
  useMutation({
    mutationFn: (input: SubmitEmployerKycInput) => employerApi.submitKyc(input),
    onSuccess: (res) => {
      queryClient.setQueryData(employerKycKey, res.data);
    },
  });

export type EmployerVerification =
  | "loading" // still checking with the server
  | "error" // could not check
  | "none" // no KYC submitted yet
  | "review" // submitted, waiting for approval
  | "verified"; // approved (kycVerified is true)

/** Where the signed-in employer stands with KYC */
export const useEmployerVerification = () => {
  const q = useEmployerKyc();
  const status: EmployerVerification = q.isLoading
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
