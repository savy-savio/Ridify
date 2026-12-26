import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { authApi } from "../lib/api/auth";
import { ApiError, setTokenGetter } from "../lib/api/client";
import { setRefreshHandler, setUnauthorizedHandler } from "../lib/api/http";
import { ChangePasswordRequest, LoginResponse } from "../lib/api/types";
import { queryClient } from "../lib/query-client";
import { useOnboardingStore } from "./onboarding-store";
import { useSavedRoles } from "./saved-role-store";
import { secureStateStorage } from "./storage";
import { useUserStore } from "./user-store";

/**
 * Holds the login token. Server calls for sign-in live in lib/api/auth.ts and
 * lib/api/mutations/auth.ts; this store only keeps the result.
 */
interface AuthState {
  token: string | null;
  /** only used if the server sends a refresh token in the response body */
  refreshToken: string | null;

  /** Saves the token and user from a successful login response */
  startSession: (res: LoginResponse) => void;
  changePassword: (input: ChangePasswordRequest) => Promise<string>;
  /** Gets a new access token. Returns it, or null if it could not. */
  refresh: () => Promise<string | null>;
  /** Clears the login on this phone only */
  logout: () => void;
  /** Tells the server, and clears the login on this phone straight away */
  signOut: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      refreshToken: null,

      startSession: (res) => {
        const token = res?.accessToken ?? res?.token;
        if (!token) {
          throw new ApiError("Sign in failed. Please try again.", 0);
        }
        set({ token, refreshToken: res.refreshToken ?? null });

        // The login response carries the user and their role
        const me = res.data;
        if (me) {
          useUserStore.setState({
            profile: {
              id: me._id ?? null,
              fullName: me.fullName ?? "",
              email: me.email ?? "",
              phoneNumber: String(me.phoneNumber ?? ""),
              role: me.role ?? null,
              // the photo the server sent at login (this is what shows the admin image)
              image: me.image ?? useUserStore.getState().profile?.image ?? null,
              searchingFor: me.searchingFor ?? null,
              roleForHome: me.roleForHome ?? null,
              roleForJob: me.roleForJob ?? null,
              // the rental role ("owner" | "rentalUser") decides the rentals dashboard
              roleForRental: me.roleForRental ?? null,
            },
          });
        }

        // Remember the choices made in onboarding on this phone
        const profile = useUserStore.getState().profile;
        const email = profile?.email ?? me?.email ?? "";
        const onboarding = useOnboardingStore.getState();
        const saved = useSavedRoles.getState();
        if (onboarding.role || onboarding.searchingFor) {
          saved.save(email, {
            ...(onboarding.searchingFor
              ? { searchingFor: onboarding.searchingFor }
              : {}),
            ...(onboarding.role ? { role: onboarding.role } : {}),
          });
        }
      },

      // TODO: connect your change-password endpoint here
      changePassword: async (input) => {
        const res = await authApi.changePassword(input);
        return res?.message ?? "Password Changed Successfully";
      },

      refresh: async () => {
        const res = await authApi.refresh(get().refreshToken);
        const token = res?.accessToken ?? res?.token ?? null;
        if (!token) return null;
        set({
          token,
          ...(res.refreshToken ? { refreshToken: res.refreshToken } : {}),
        });
        return token;
      },

      logout: () => {
        set({ token: null, refreshToken: null });
        useUserStore.getState().clear();
        // forget cached server data so the next account never sees it
        queryClient.clear();
        // so the next account on this phone doesn't inherit these choices
        useOnboardingStore.getState().reset();
      },

      signOut: () => {
        const { token, refreshToken } = get();
        get().logout(); // the user is out immediately
        if (token) authApi.logout(token, refreshToken).catch(() => {});
      },
    }),
    {
      name: "ridify.auth",
      storage: createJSONStorage(() => secureStateStorage),
      partialize: (s) => ({ token: s.token, refreshToken: s.refreshToken }),
    },
  ),
);

// Let the data layer read the token without importing this store
setTokenGetter(() => useAuthStore.getState().token);

// A request got a 401: try to refresh. If that fails, sign the user out.
setRefreshHandler(() => useAuthStore.getState().refresh());
setUnauthorizedHandler(() => useAuthStore.getState().logout());

// ---------- waiting for the saved token to load at app start ----------

export const waitForAuthHydration = () =>
  new Promise<void>((resolve) => {
    if (useAuthStore.persist.hasHydrated()) {
      resolve();
      return;
    }
    const unsubscribe = useAuthStore.persist.onFinishHydration(() => {
      unsubscribe();
      resolve();
    });
  });

export const useAuthHydrated = () => {
  const [hydrated, setHydrated] = useState(useAuthStore.persist.hasHydrated());
  useEffect(() => {
    const unsubscribe = useAuthStore.persist.onFinishHydration(() =>
      setHydrated(true),
    );
    setHydrated(useAuthStore.persist.hasHydrated());
    return unsubscribe;
  }, []);
  return hydrated;
};
