import { AppState } from "react-native";
import { focusManager, QueryClient } from "@tanstack/react-query";
import { isApiError } from "./api/client";

/**
 * One QueryClient for the whole app (it holds the cache of server data).
 *
 * - Data counts as fresh for 1 minute, and stays cached for 5 minutes after
 *   no screen is using it.
 * - Requests are retried up to 2 times, but never when the server said the
 *   request itself was wrong (400-499), because retrying would not help.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: (failureCount, error) => {
        if (isApiError(error) && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
    },
    mutations: {
      retry: 0,
    },
  },
});

/**
 * React Native has no "window focus", so tell TanStack Query when the app
 * comes back to the foreground. Screens then refresh stale data on return.
 */
AppState.addEventListener("change", (status) => {
  focusManager.setFocused(status === "active");
});