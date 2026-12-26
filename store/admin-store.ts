import { router } from "expo-router";
import { create } from "zustand";
import { adminApi, Inspection, Kyc, Property, User } from "../lib/api/admin";
import { authApi } from "../lib/api/auth";
import { getErrorMessage } from "../lib/api/client";
import { isAdminRole } from "../lib/api/values";
import { useAuthStore } from "./auth-store";
import { useUserStore } from "./user-store";

interface AdminState {
  kyc: Kyc[];
  verified: Kyc[];
  pending: Kyc[];
  users: User[];
  properties: Property[];
  inspections: Inspection[];
  loading: boolean;
  error: string;
  read: string[];
  /** Signs in with an email or phone number. Only accounts whose server role is "admin" get in. */
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  load: () => Promise<void>;
  approveKyc: (id: string) => Promise<void>;
  removeKyc: (id: string) => Promise<void>;
  removeUser: (id: string, reason: string) => Promise<void>;
  removeProperty: (id: string, reason: string) => Promise<void>;
  markRead: (ids: string[]) => void;
}

export const useAdmin = create<AdminState>((set, get) => ({
  kyc: [],
  verified: [],
  pending: [],
  users: [],
  properties: [],
  inspections: [],
  loading: false,
  error: "",
  read: [],

  // POST /api/v1/user/login, then check the account really is an admin
  login: async (identifier, password) => {
    const res = await authApi.login({
      emailOrPhoneNumber: identifier.trim(),
      password,
    });
    useAuthStore.getState().startSession(res);

    const role = useUserStore.getState().profile?.role;
    if (!isAdminRole(role)) {
      // a normal account must never stay signed in through the admin door
      useAuthStore.getState().logout();
      throw new Error("This account does not have admin access.");
    }
    router.replace("/admin" as never);
  },

  // tells the server (/api/v1/user/logout) and signs out on this phone
  logout: () => useAuthStore.getState().signOut(),

  load: async () => {
    set({ loading: true, error: "" });

    // each request succeeds or fails on its own, so one broken endpoint
    // never hides the data that did load
    const [kyc, verified, pending, users, properties, inspections] =
      await Promise.allSettled([
        adminApi.kyc(),
        adminApi.verifiedKyc(),
        adminApi.unverifiedKyc(),
        adminApi.users(),
        adminApi.properties(),
        adminApi.inspections(),
      ]);

    const patch: Partial<AdminState> = {};
    if (kyc.status === "fulfilled") patch.kyc = kyc.value;
    if (verified.status === "fulfilled") patch.verified = verified.value;
    if (pending.status === "fulfilled") patch.pending = pending.value;
    if (users.status === "fulfilled") patch.users = users.value;
    if (properties.status === "fulfilled") patch.properties = properties.value;
    if (inspections.status === "fulfilled") patch.inspections = inspections.value;

    // the first failure (if any) is shown where a list is empty, so we can see why
    const failed = [kyc, verified, pending, users, properties, inspections].find(
      (r): r is PromiseRejectedResult => r.status === "rejected",
    );

    set({
      ...patch,
      loading: false,
      error: failed ? getErrorMessage(failed.reason) : "",
    });
  },

  approveKyc: async (id) => {
    await adminApi.setKycStatus(id);
    await get().load();
  },
  removeKyc: async (id) => {
    await adminApi.deleteKyc(id);
    await get().load();
  },
  removeUser: async (id, reason) => {
    await adminApi.deleteUser(id, reason);
    await get().load();
  },
  removeProperty: async (id, reason) => {
    await adminApi.deleteProperty(id, reason);
    await get().load();
  },
  markRead: (ids) => set((s) => ({ read: [...new Set([...s.read, ...ids])] })),
}));

// ---- Activity: built from the data above (there is no activity endpoint) ----
export interface Activity {
  id: string;
  kind: "kyc" | "property" | "user" | "verified" | "occupied";
  title: string;
  body: string;
  at: string;
  href: string;
}

export const useActivity = (): Activity[] => {
  const { pending, verified, users, properties } = useAdmin();
  const items: Activity[] = [
    ...pending.map((k) => ({
      id: `k${k.id}`,
      kind: "kyc" as const,
      title: "New KYC submission",
      body: `${k.name} submitted identity documents for review.`,
      at: k.submittedAt,
      href: "/admin/kyc",
    })),
    ...properties.map((p) => ({
      id: `p${p.id}`,
      kind: (p.available ? "property" : "occupied") as "property" | "occupied",
      title: p.available ? "New property listed" : "Property availability changed",
      body: p.available
        ? `${p.title} was added.`
        : `${p.title} is now marked as occupied.`,
      at: p.createdAt,
      href: `/admin/property/${p.id}`,
    })),
    ...users.map((u) => ({
      id: `u${u.id}`,
      kind: "user" as const,
      title: "New landlord registered",
      body: `${u.name} created an account.`,
      at: u.joinedAt,
      href: `/admin/user/${u.id}`,
    })),
    ...verified.map((k) => ({
      id: `v${k.id}`,
      kind: "verified" as const,
      title: "KYC successfully verified",
      body: `${k.name} is now approved to publish listings.`,
      at: k.submittedAt,
      href: "/admin/kyc",
    })),
  ];
  return items.sort((a, b) => +new Date(b.at) - +new Date(a.at));
};