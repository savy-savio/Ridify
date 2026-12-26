import { useMutation } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useAuthStore } from "../../store/auth-store";
import { ApiError } from "./client";
import { api } from "./http";
import { waitForServer } from "./warm-up";
import type { LoginResponse } from "./types";

// Closes the sign-in window when the app is opened from the browser (needed on web)
WebBrowser.maybeCompleteAuthSession();

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

/** GET /api/v1/user/google: sends the browser to Google's consent screen */
export const GOOGLE_START_URL = `${BASE_URL}/api/v1/user/google`;

/**
 * The deep link the server redirects to when it is done
 * (MOBILE_APP_REDIRECT on the server). The app scheme "ridify" is set in app.json.
 * To test in Expo Go, set EXPO_PUBLIC_GOOGLE_REDIRECT in .env to the same exp:// link
 * the server uses; leave it out for development and production builds.
 *   success: ridify://google-auth?token=...
 *   failure: ridify://google-auth?error=Google%20authentication%20failed
 */
export const GOOGLE_REDIRECT_URL =
  process.env.EXPO_PUBLIC_GOOGLE_REDIRECT || "ridify://google-auth";

/** GET /api/v1/user/me: the signed-in user */
interface MeResponse {
  message: string;
  data: {
    _id?: string;
    fullName?: string;
    email?: string;
    phoneNumber?: string | number;
    isVerified?: boolean;
    roleForHome?: string | null;
    categoryForArtisan?: string | null;
    roleForJob?: string | null;
    searchingFor?: string | null;
    role?: string | null;
    image?: string | null;
  };
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Opens Google in the phone's browser and waits for the app deep link, then asks
 * the server who the person is (GET /api/v1/user/me).
 * Returns null if the person closed the window. Throws the server's error
 * message if Google sign-in failed.
 */
export const googleSignIn = async (): Promise<LoginResponse | null> => {
  if (!BASE_URL) {
    throw new ApiError(
      "The API address is not set. Add EXPO_PUBLIC_API_URL to your .env file.",
      0,
      "network",
    );
  }

  // Wait for a sleeping server first, so the browser opens straight onto Google
  await waitForServer();

  const result = await WebBrowser.openAuthSessionAsync(GOOGLE_START_URL, GOOGLE_REDIRECT_URL);
  if (result.type !== "success") return null; // cancelled or dismissed

  const { queryParams } = Linking.parse(result.url);
  const error = first(queryParams?.error);
  if (error) throw new ApiError(error);

  const token = first(queryParams?.token);
  if (!token) throw new ApiError("Google sign-in did not finish. Please try again.");

  // If the server ever adds the refresh token to the link, keep it
  const refreshToken = first(queryParams?.refreshToken);

  // Use the token for the next request, then load the person
  useAuthStore.setState({ token, refreshToken: refreshToken ?? null });
  let me: MeResponse["data"];
  try {
    me = (await api.get<MeResponse>("/api/v1/user/me")).data;
  } catch (e) {
    useAuthStore.setState({ token: null, refreshToken: null });
    throw e;
  }

  return {
    message: "Signed in with Google",
    token,
    ...(refreshToken ? { refreshToken } : {}),
    data: {
      _id: me?._id,
      fullName: me?.fullName,
      email: me?.email,
      phoneNumber: me?.phoneNumber,
      role: me?.role ?? null,
      image: me?.image ?? null,
      searchingFor: me?.searchingFor ?? null,
      roleForHome: me?.roleForHome ?? null,
      roleForJob: me?.roleForJob ?? null,
    },
  };
};

/** Google sign-in / sign-up. On success the token and user are saved like a normal login. */
export const useGoogleSignInMutation = () =>
  useMutation({
    mutationFn: async () => {
      const res = await googleSignIn();
      if (!res) return null;
      useAuthStore.getState().startSession(res);
      return res;
    },
  });