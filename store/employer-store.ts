import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { asyncStateStorage } from "./storage";

export interface EmployerProfile {
  fullName: string;
  accountType: "employer" | "agency";
  organisation: string;
  registrationNumber: string;
  submittedAt: string;
}

interface EmployerState {
  /** Submitted verification profiles, by account email */
  byEmail: Record<string, EmployerProfile>;
  submit: (email: string, profile: EmployerProfile) => void;
  get: (email: string) => EmployerProfile | null;
}

const key = (email: string) => email.trim().toLowerCase();

export const useEmployerStore = create<EmployerState>()(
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
      name: "ridify.employer",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ byEmail: s.byEmail }),
    },
  ),
);
