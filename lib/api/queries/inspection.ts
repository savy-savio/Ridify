import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { inspectionApi, sortNewest } from "../inspection";
import type {
  CreateInspectionInput,
  UpdateInspectionStatusInput,
} from "../types";

export const inspectionKeys = {
  all: ["inspections"] as const,
  mine: ["inspections", "mine"] as const,
  mineOne: (id: string) => ["inspections", "mine", id] as const,
  landlord: ["inspections", "landlord"] as const,
  landlordOne: (id: string) => ["inspections", "landlord", id] as const,
};

/** Requests the signed-in user made (newest first) */
export const useMyInspections = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: inspectionKeys.mine,
    queryFn: async () => sortNewest((await inspectionApi.myRequests()).data ?? []),
    enabled: hasToken,
  });
};

/** One request the signed-in user made */
export const useMyInspection = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: inspectionKeys.mineOne(id ?? ""),
    queryFn: async () => (await inspectionApi.myRequest(id as string)).data,
    enabled: hasToken && !!id,
  });
};

/** Requests sent to the signed-in landlord (newest first) */
export const useLandlordInspections = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: inspectionKeys.landlord,
    queryFn: async () =>
      sortNewest((await inspectionApi.landlordRequests()).data ?? []),
    enabled: hasToken,
  });
};

/** One request sent to the signed-in landlord */
export const useLandlordInspection = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: inspectionKeys.landlordOne(id ?? ""),
    queryFn: async () => (await inspectionApi.landlordRequest(id as string)).data,
    enabled: hasToken && !!id,
  });
};

/** Ask to inspect a property */
export const useCreateInspection = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInspectionInput) => inspectionApi.create(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: inspectionKeys.mine });
    },
  });
};

/** Landlord approves or declines a request */
export const useUpdateInspectionStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: UpdateInspectionStatusInput & { id: string }) =>
      inspectionApi.updateStatus(id, input),
    onSuccess: () => {
      // the lists and the single request both change
      qc.invalidateQueries({ queryKey: inspectionKeys.landlord });
    },
  });
};