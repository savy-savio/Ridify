import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStateStorage } from "./storage";

export interface ArtisanProfile {
  fullName: string;
  trade: string;
  experience: string;
  availability: string;
  location: string;
  submittedAt: string;
}

interface ArtisanState {
  /** Submitted verification profiles, by account email */
  byEmail: Record<string, ArtisanProfile>;
  submit: (email: string, profile: ArtisanProfile) => void;
  get: (email: string) => ArtisanProfile | null;
}

const key = (email: string) => email.trim().toLowerCase();

export const useArtisanStore = create<ArtisanState>()(
  persist(
    (set, get) => ({
      byEmail: {},
      submit: (email, profile) => {
        const k = key(email);
        if (!k) return;
        set((s) => ({ byEmail: { ...s.byEmail, [k]: profile } }));
      },
      get: (email) => get().byEmail[key(email)] ?? null,
    }),
    {
      name: "ridify.artisan",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ byEmail: s.byEmail }),
    },
  ),
);