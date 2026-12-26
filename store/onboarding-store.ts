import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getErrorMessage } from "../lib/api/client";
import { userApi } from "../lib/api/user";
import { SEARCHING_FOR_API, SearchingFor, toRoleBody } from "../lib/api/values";
import { useSavedRoles } from "./saved-role-store";
import { asyncStateStorage } from "./storage";
import { useUserStore } from "./user-store";

/**
 * The "what are you looking for" and "who are you" choices are made BEFORE the
 * user has an account, but they can only be saved to an account once signed in.
 * So they are kept here and saved to the account right after the first sign-in.
 */
interface OnboardingState {
  searchingFor: SearchingFor | null;
  role: string | null; // app role id, e.g. "landlord"
  artisanCategory: string | null; // the trade an artisan picked, as the server spells it, e.g. "Plumber"
  searchingForSynced: boolean;
  roleSynced: boolean;

  setSearchingFor: (value: SearchingFor) => void;
  setRole: (roleId: string) => void;
  /** The trade an artisan picked (null for everyone else) */
  setArtisanCategory: (category: string | null) => void;
  /**
   * Saves anything not yet saved to the account. Never throws: failures are retried next time.
   * Returns null when everything is saved, or the server's error message when something failed.
   */
  syncToServer: () => Promise<string | null>;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      searchingFor: null,
      role: null,
      artisanCategory: null,
      searchingForSynced: false,
      roleSynced: false,

      setSearchingFor: (value) => {
        set({ searchingFor: value, searchingForSynced: false });
        const email = useUserStore.getState().profile?.email;
        if (email)
          useSavedRoles.getState().save(email, { searchingFor: value });
      },

      setRole: (roleId) => {
        set({ role: roleId, roleSynced: false });
        const email = useUserStore.getState().profile?.email;
        if (email) useSavedRoles.getState().save(email, { role: roleId });
      },

      setArtisanCategory: (category) =>
        set({ artisanCategory: category, roleSynced: false }),

      syncToServer: async () => {
        const { searchingFor, role, artisanCategory } = get();
        let searchingForSynced = get().searchingForSynced;

        // 1. "what are you looking for" first
        //    POST /api/v1/user/whatAreYouLookingFor  { searchingFor: "findAHome" }
        if (searchingFor && !searchingForSynced) {
          try {
            const res = await userApi.whatAreYouLookingFor({
              searchingFor: SEARCHING_FOR_API[searchingFor],
            });
            set({ searchingForSynced: true });
            searchingForSynced = true;

            // keep the cached profile in step with what was saved
            const current = useUserStore.getState().profile;
            if (current) {
              useUserStore.setState({
                profile: {
                  ...current,
                  searchingFor:
                    res?.searchingFor ?? SEARCHING_FOR_API[searchingFor],
                },
              });
            }
          } catch (error) {
            if (__DEV__)
              console.warn(
                "[onboarding] searchingFor sync failed:",
                getErrorMessage(error),
              );
            // don't send the role until this one is saved
            return `Could not save what you are looking for: ${getErrorMessage(error)}`;
          }
        }

        // 2. the role
        //    POST /api/v1/user/roleSelect  { roleForHome | roleForJob, categoryForArtisan? }
        if (role && !get().roleSynced) {
          // the server needs the trade for artisans
          if (role === "artisan" && !artisanCategory) {
            return "Pick your trade to continue.";
          }
          try {
            const res = await userApi.roleSelect(
              toRoleBody(role, artisanCategory ?? undefined),
            );
            set({ roleSynced: true });

            // keep the cached profile in step with what was saved
            const profile = useUserStore.getState().profile;
            if (profile) {
              useUserStore.setState({
                profile: {
                  ...profile,
                  searchingFor: res.data?.searchingFor ?? profile.searchingFor,
                  roleForHome: res.data?.roleForHome ?? profile.roleForHome,
                  roleForJob: res.data?.roleForJob ?? profile.roleForJob,
                  roleForRental:
                    res.data?.roleForRental ?? profile.roleForRental,
                },
              });
            }
          } catch (error) {
            if (__DEV__)
              console.warn(
                "[onboarding] role sync failed:",
                getErrorMessage(error),
              );
            return `Could not save your role: ${getErrorMessage(error)}`;
          }
        }

        return null;
      },

      reset: () =>
        set({
          searchingFor: null,
          role: null,
          artisanCategory: null,
          searchingForSynced: false,
          roleSynced: false,
        }),
    }),
    {
      name: "ridify.onboarding",
      // bumped so choices saved with the old (wrong) value are sent again
      version: 2,
      migrate: (persisted: any) => ({
        ...persisted,
        searchingForSynced: false,
        roleSynced: false,
      }),
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({
        searchingFor: s.searchingFor,
        role: s.role,
        artisanCategory: s.artisanCategory,
        searchingForSynced: s.searchingForSynced,
        roleSynced: s.roleSynced,
      }),
    },
  ),
);