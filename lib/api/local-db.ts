/**
 * On-device storage that replaces the old server.
 *
 * - Account details live in AsyncStorage.
 * - Passwords live in the phone's secure keychain / keystore (SecureStore).
 * - Nothing here makes a network request.
 *
 * This is a stand-in for a real backend: it is fine for working offline or
 * demoing, but it is not a security boundary.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { ApiError, getToken } from "./client";

const ACCOUNTS_KEY = "ridify.local.accounts";
const KYC_KEY = "ridify.local.kyc";
const PROPERTIES_KEY = "ridify.local.properties";

export const SESSION_PREFIX = "local:";
export const ADMIN_TOKEN = "local-admin";

export interface LocalAccount {
  fullName: string;
  email: string;
  phoneNumber: string;
  verified: boolean;
  image: string | null;
  searchingFor: string | null;
  roleForHome: string | null;
  roleForJob: string | null;
  categoryForJob: string | null;
  createdAt: string;
}

// ---------- generic JSON helpers ----------

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T | null;
    // A stored "null" (or a wrong shape) must never reach the screens
    if (parsed === null || parsed === undefined) return fallback;
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

const writeJson = (key: string, value: unknown) =>
  AsyncStorage.setItem(key, JSON.stringify(value));

// ---------- accounts ----------

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
const digits = (v: string) => v.replace(/\D/g, "");

export const loadAccounts = () =>
  readJson<Record<string, LocalAccount>>(ACCOUNTS_KEY, {});

export const saveAccounts = (accounts: Record<string, LocalAccount>) =>
  writeJson(ACCOUNTS_KEY, accounts);

export const findAccountByIdentifier = async (identifier: string) => {
  const accounts = await loadAccounts();
  const id = identifier.trim().toLowerCase();
  const idDigits = digits(id);
  return (
    Object.values(accounts).find(
      (a) =>
        a.email === id ||
        (idDigits.length >= 10 &&
          digits(a.phoneNumber).slice(-10) === idDigits.slice(-10)),
    ) ?? null
  );
};

/** The account of whoever is signed in. Throws a 401 if nobody is. */
export const requireCurrentAccount = async () => {
  const token = getToken();
  if (!token || !token.startsWith(SESSION_PREFIX)) {
    throw new ApiError("Please sign in to continue.", 401);
  }
  const email = token.slice(SESSION_PREFIX.length);
  const accounts = await loadAccounts();
  const account = accounts[email];
  if (!account) throw new ApiError("Please sign in to continue.", 401);
  return { account, accounts };
};

// ---------- passwords (secure storage) ----------

// SecureStore keys may only contain letters, digits, ".", "-" and "_"
const pwKey = (email: string) =>
  "ridify_pw_" +
  Array.from(email)
    .map((c) => c.charCodeAt(0).toString(16))
    .join("");

export const setPassword = (email: string, password: string) =>
  SecureStore.setItemAsync(pwKey(email), password);

export const checkPassword = async (email: string, password: string) =>
  (await SecureStore.getItemAsync(pwKey(email))) === password;

export const removePassword = (email: string) =>
  SecureStore.deleteItemAsync(pwKey(email)).catch(() => {});

// ---------- KYC + properties (shown in the admin screens) ----------

export interface LocalKyc {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  verified: boolean;
  submittedAt: string;
  docType: string;
  docUrl: string;
}

export interface LocalProperty {
  id: string;
  title: string;
  address: string;
  price: number;
  available: boolean;
  image: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  about: string;
  amenities: string[];
  landlordId: string;
  landlordName: string;
  createdAt: string;
}

export const loadKyc = () => readJson<LocalKyc[]>(KYC_KEY, []);
export const saveKyc = (items: LocalKyc[]) => writeJson(KYC_KEY, items);
export const loadProperties = () =>
  readJson<LocalProperty[]>(PROPERTIES_KEY, []);
export const saveProperties = (items: LocalProperty[]) =>
  writeJson(PROPERTIES_KEY, items);