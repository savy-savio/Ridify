import { useMutation } from "@tanstack/react-query";
import { Platform } from "react-native";
import { useAuthStore } from "../../store/auth-store";
import { authApi } from "./auth";
import { ApiError } from "./client";
import type { LoginResponse } from "./types";

/**
 * Apple sign-in only exists on iPhones. The two native modules are loaded
 * carefully so Android (and an iPhone build made before the packages were
 * added) never crashes.
 */
type AppleModule = typeof import("expo-apple-authentication");
type CryptoModule = typeof import("expo-crypto");
let AppleAuth: AppleModule | null = null;
let Crypto: CryptoModule | null = null;
if (Platform.OS === "ios") {
  try {
    AppleAuth = require("expo-apple-authentication") as AppleModule;
    Crypto = require("expo-crypto") as CryptoModule;
  } catch {
    AppleAuth = null;
    Crypto = null;
  }
}
export const getAppleAuth = () => AppleAuth;

/**
 * true  -> Apple gets the SHA-256 hash of the nonce, the server gets the plain one
 *          (the standard way: the server hashes it and compares)
 * false -> Apple gets the plain nonce too (use this if your server expects the
 *          nonce inside the token to equal the plain value)
 */
const HASH_NONCE = true;

const randomNonce = () =>
  Array.from(Crypto!.getRandomBytes(16))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

/**
 * Asks Apple for the person's identity, then sends the token to
 * POST /api/v1/user/apple. Returns null if the person closed the Apple sheet.
 */
export const appleSignIn = async (): Promise<LoginResponse | null> => {
  if (!AppleAuth || !Crypto) {
    throw new ApiError("Sign in with Apple isn’t available on this device.");
  }
  try {
    const nonce = randomNonce();
    const appleNonce = HASH_NONCE
      ? await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce)
      : nonce;

    const credential = await AppleAuth.signInAsync({
      requestedScopes: [
        AppleAuth.AppleAuthenticationScope.FULL_NAME,
        AppleAuth.AppleAuthenticationScope.EMAIL,
      ],
      nonce: appleNonce,
    });
    if (!credential.identityToken) {
      throw new ApiError("Apple didn’t return an identity token. Please try again.");
    }
    const fullName = [credential.fullName?.givenName, credential.fullName?.familyName]
      .filter(Boolean)
      .join(" ");

    return await authApi.apple({
      identityToken: credential.identityToken,
      nonce,
      ...(fullName ? { fullName } : {}),
    });
  } catch (e: any) {
    if (e?.code === "ERR_REQUEST_CANCELED") return null; // the person cancelled
    throw e;
  }
};

/** Apple sign-in / sign-up. On success the token and user are saved like a normal login. */
export const useAppleSignInMutation = () =>
  useMutation({
    mutationFn: async () => {
      const res = await appleSignIn();
      if (!res) return null;
      useAuthStore.getState().startSession(res);
      return res;
    },
  });