import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { useUserStore } from "../../../store/user-store";
import { userIdFromToken } from "../../token-user-id";
import { queryClient } from "../../query-client";
import { landlordApi, type PropertyStatus } from "../landlord";
import type {
  PropertyListStatus,
  UpdatePropertyInput,
  UploadPropertyInput,
} from "../types";

export const myPropertiesKey = ["landlord", "properties"] as const;
// Both keys below start with myPropertiesKey, so invalidating myPropertiesKey
// refreshes the list, every single property and the archived list together.
export const archivedPropertiesKey = [...myPropertiesKey, "archived"] as const;
export const propertiesByStatusKey = (status: string) =>
  [...myPropertiesKey, "status", status] as const;
export const allByStatusKey = (status: string, limit: number) =>
  [...myPropertiesKey, "allByStatus", status, limit] as const;
export const viewStatsKey = (id: string) =>
  [...myPropertiesKey, "viewStats", id] as const;
export const propertyKey = (id: string) =>
  [...myPropertiesKey, "detail", id] as const;

const refreshList = () =>
  queryClient.invalidateQueries({ queryKey: myPropertiesKey });

/** The signed-in landlord's properties (newest data from the server) */
export const useMyProperties = () => {
  const token = useAuthStore((s) => s.token);
  // the endpoint wants the landlord's own user id in the URL
  const myId = useUserStore((s) => s.profile?.id) || userIdFromToken(token);
  return useQuery({
    queryKey: [...myPropertiesKey, "list", myId] as const,
    queryFn: () => landlordApi.getProperties(myId),
    enabled: !!token && !!myId,
  });
};

/** The landlord's properties with one status (pass undefined to skip loading) */
export const usePropertiesByStatus = (status?: PropertyStatus) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: propertiesByStatusKey(status ?? ""),
    queryFn: () => landlordApi.getPropertiesByStatus(status as PropertyStatus),
    enabled: hasToken && !!status,
  });
};

/**
 * Properties with one status, loaded a page at a time (getAllByStatus).
 * Use data.pages for the rows, fetchNextPage() / hasNextPage for "load more".
 * Pass undefined to skip loading.
 */
export const useAllPropertiesByStatus = (
  status?: PropertyListStatus,
  limit = 20,
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: allByStatusKey(status ?? "", limit),
    queryFn: ({ pageParam }) =>
      landlordApi.getAllByStatus({
        status: status as PropertyListStatus,
        page: pageParam,
        limit,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && !!status,
  });
};

/** View statistics for one property (pass undefined to skip loading) */
export const useViewStats = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: viewStatsKey(id ?? ""),
    queryFn: () => landlordApi.getViewStats(id as string),
    enabled: hasToken && !!id,
  });
};

/** One property with every field (beds, baths, area, description, amenities...) */
export const useProperty = (id?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: propertyKey(id ?? ""),
    queryFn: () => landlordApi.getProperty(id as string),
    enabled: hasToken && !!id,
  });
};

/** The signed-in landlord's archived properties */
export const useArchivedProperties = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: archivedPropertiesKey,
    queryFn: landlordApi.getArchivedProperties,
    enabled: hasToken,
  });
};

/** Upload a new property (multipart) */
export const useUploadProperty = () =>
  useMutation({
    mutationFn: (input: UploadPropertyInput) => landlordApi.uploadProperty(input),
    onSuccess: refreshList,
  });

/** Update a property. Pass { id, input } with only the fields that changed. */
export const useUpdateProperty = () =>
  useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdatePropertyInput }) =>
      landlordApi.updateProperty(id, input),
    onSuccess: refreshList,
  });

/** Archive a property. Pass the property id. */
export const useArchiveProperty = () =>
  useMutation({
    mutationFn: (id: string) => landlordApi.archiveProperty(id),
    onSuccess: refreshList,
  });

/** Move an archived property back to My listings. Pass the property id. */
export const useUnarchiveProperty = () =>
  useMutation({
    mutationFn: (id: string) => landlordApi.unarchiveProperty(id),
    onSuccess: refreshList,
  });

/** Change a property's status. Pass { id, status } (e.g. "Rented"). */
export const useChangePropertyStatus = () =>
  useMutation({
    mutationFn: ({ id, status }: { id: string; status: PropertyStatus }) =>
      landlordApi.changePropertyStatus(id, status),
    onSuccess: refreshList,
  });

/** Delete a property for good. Pass the property id. */
export const useDeleteProperty = () =>
  useMutation({
    mutationFn: (id: string) => landlordApi.deleteProperty(id),
    onSuccess: refreshList,
  });