import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PickedImage } from "../lib/api/types";
import { userApi } from "../lib/api/user";
import { asyncStateStorage } from "./storage";

export interface Profile {
  id?: string | null;
  fullName: string;
  email: string;
  phoneNumber: string; // always kept as a string, e.g. "8012345678"
  image: string | null;
  /** the account role the server sent at login, e.g. "admin" or "landlord" */
  role?: string | null;
  // what the server has saved from onboarding
  searchingFor?: string | null;
  roleForHome?: string | null;
  roleForJob?: string | null;
  roleForRental?: string | null;
}

interface UserState {
  profile: Profile | null;
  isLoading: boolean;

  /** Reads the saved profile from this device */
  fetchProfile: () => Promise<Profile>;
  /** Saves name and/or photo on the server */
  updateProfile: (input: {
    fullName?: string;
    image?: PickedImage;
  }) => Promise<Profile>;
  clear: () => void;
}

const EMPTY_PROFILE: Profile = {
  id: null,
  role: null,
  fullName: "",
  email: "",
  phoneNumber: "",
  image: null,
  searchingFor: null,
  roleForHome: null,
  roleForJob: null,
  roleForRental: null,
};

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      profile: null,
      isLoading: false,

      fetchProfile: async () => {
        set({ isLoading: true });
        try {
          const res = await userApi.getUser();
          const profile: Profile = {
            id: get().profile?.id ?? null,
            role: get().profile?.role ?? null,
            fullName: res.info?.fullName ?? res.info?.fullname ?? "",
            email: res.info?.email ?? "",
            phoneNumber: String(res.info?.phoneNumber ?? ""),
            image: res.img || get().profile?.image || null,
            searchingFor:
              res.info?.searchingFor ?? get().profile?.searchingFor ?? null,
            roleForHome:
              res.info?.roleForHome ?? get().profile?.roleForHome ?? null,
            roleForJob:
              res.info?.roleForJob ?? get().profile?.roleForJob ?? null,
            roleForRental:
              res.info?.roleForRental ?? get().profile?.roleForRental ?? null,
          };
          set({ profile });
          return profile;
        } finally {
          set({ isLoading: false });
        }
      },

      updateProfile: async (input) => {
        const current = get().profile ?? EMPTY_PROFILE;
        // always send the name: the server writes it into the "... updated their profile"
        // notification, and it says "undefined" when only a photo is sent
        const res = await userApi.updateUser({
          ...input,
          fullName: input.fullName?.trim() || current.fullName,
        });
        const profile: Profile = {
          ...current,
          fullName: res.data?.fullName ?? input.fullName ?? current.fullName,
          image: res.data?.image ?? input.image?.uri ?? current.image,
        };
        set({ profile });
        return profile;
      },

      clear: () => set({ profile: null, isLoading: false }),
    }),
    {
      name: "ridify.user",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ profile: s.profile }),
    },
  ),
);
