import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { savedApi } from "../saved";
import type { SavedPropertySummary, SavedRecord } from "../types";

export const savedKey = ["saved", "all"] as const;
export const savedOneKey = (propertyId: string) =>
  ["saved", "one", propertyId] as const;

/** Every property the signed-in user saved */
export const useSavedProperties = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: savedKey,
    queryFn: savedApi.getAllSaved,
    enabled: hasToken,
  });
};

/** One saved record for a property, or null if it isn't saved */
export const useSavedProperty = (propertyId?: string) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: savedOneKey(propertyId ?? ""),
    queryFn: () => savedApi.getOneSaved(propertyId as string),
    enabled: hasToken && !!propertyId,
  });
};

interface ToggleVars {
  propertyId: string;
  /** true = save it, false = remove it */
  save: boolean;
  /** shown straight away in the Saved tab while the server confirms */
  summary?: SavedPropertySummary;
}

/**
 * Save or unsave a property. The list updates instantly, rolls back if the
 * server says no, and is refreshed from the server once it answers.
 */
const useToggleSavedMutation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ propertyId, save }: ToggleVars) =>
      save ? savedApi.saveProperty(propertyId) : savedApi.unsaveProperty(propertyId),
    onMutate: async ({ propertyId, save, summary }) => {
      await qc.cancelQueries({ queryKey: savedKey });
      const previous = qc.getQueryData<SavedRecord[]>(savedKey);
      qc.setQueryData<SavedRecord[]>(savedKey, (old = []) => {
        if (!save) return old.filter((r) => r.property._id !== propertyId);
        if (old.some((r) => r.property._id === propertyId)) return old;
        const property = summary ?? {
          _id: propertyId,
          title: "",
          city: "",
          state: "",
          price: 0,
        };
        return [
          { _id: `pending-${propertyId}`, user: "", property, createdAt: new Date().toISOString() },
          ...old,
        ];
      });
      return { previous };
    },
    onError: (_e, _vars, ctx) => {
      if (ctx?.previous) qc.setQueryData(savedKey, ctx.previous);
    },
    onSettled: (_d, _e, { propertyId }) => {
      qc.invalidateQueries({ queryKey: savedKey });
      qc.invalidateQueries({ queryKey: savedOneKey(propertyId) });
    },
  });
};

/**
 * Everything a heart/bookmark button needs:
 *   isSaved(id)  true when the user saved that property
 *   toggle(...)  saves it, or removes it if already saved
 */
export const useSavedToggle = () => {
  const saved = useSavedProperties();
  const mutation = useToggleSavedMutation();
  const ids = new Set((saved.data ?? []).map((r) => r.property._id));

  return {
    isSaved: (propertyId: string) => ids.has(propertyId),
    toggle: (propertyId: string, summary?: SavedPropertySummary) =>
      mutation.mutate({ propertyId, save: !ids.has(propertyId), summary }),
    unsave: (propertyId: string) =>
      mutation.mutate({ propertyId, save: false }),
    error: mutation.error,
    isPending: mutation.isPending,
  };
};