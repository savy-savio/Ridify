import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStateStorage } from "./storage";

export interface SavedChoice {
  searchingFor: "home" | "work" | "rental" | null;
  role: string | null;
}

interface SavedRoleState {
  byEmail: Record<string, SavedChoice>;
  save: (email: string, patch: Partial<SavedChoice>) => void;
  get: (email: string) => SavedChoice | null;
}

const key = (email: string) => email.trim().toLowerCase();

export const useSavedRoles = create<SavedRoleState>()(
  persist(
    (set, get) => ({
      byEmail: {},
      save: (email, patch) => {
        const k = key(email);
        if (!k) return;
        set((s) => ({
          byEmail: {
            ...s.byEmail,
            [k]: Object.assign(
              { searchingFor: null, role: null },
              s.byEmail[k],
              patch,
            ),
          },
        }));
      },
      get: (email) => get().byEmail[key(email)] ?? null,
    }),
    {
      name: "ridify.savedRoles",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ byEmail: s.byEmail }),
    },
  ),
);
