/**
 * Admin endpoints for rentals and rental-owner KYC (all need an admin login).
 *
 * Rentals
 *   GET    /api/v1/admin/rentals                   every listing, deleted ones included (paged)
 *   GET    /api/v1/admin/rentals/{rentalId}        one listing in full (deleted ones are "not found")
 *   GET    /api/v1/admin/ByVendoe/{rentalOwnerId}  one vendor's active listings, short preview (paged)
 *   DELETE /api/v1/admin/delete/{rentalId}         soft delete, with { reason }
 *
 * Rental owner KYC
 *   GET    /api/v1/admin/unverified                waiting for review (no paging)
 *   GET    /api/v1/admin/verified                  already verified (paged)
 *   GET    /api/v1/admin/allRentalKyc              every submission (no paging)
 *   GET    /api/v1/admin/rentalKyc/{kycId}         one submission
 *   PUT    /api/v1/admin/updateKyc/{kycId}         verify / unverify, with { kycVerified }
 *   DELETE /api/v1/admin/kyc/{kycId}               permanently delete a submission
 *
 * "ByVendoe" is spelled like that on the server. The docs do not say which HTTP verb
 * the rental delete uses: DELETE with a body is used here (like deleteProperty).
 * If your backend differs, change `method` in `deleteRental` below.
 */
import { isApiError } from "./client";
import { api, request } from "./http";
import type { Rental } from "./rental";

/* ------------------------------- Types ------------------------------- */

/** The short owner profile attached to a KYC (the name field is not always the same) */
export interface KycOwner {
  _id: string;
  fullName?: string;
  fullLegalName?: string;
  email?: string;
  phoneNumber?: string;
}

export interface AdminRentalKyc {
  _id: string;
  /** a plain id, or the filled-in owner profile */
  rentalOwnerId: string | KycOwner;
  fullLegalName: string;
  phoneNumber: string;
  email: string;
  cityOrLocation: string;
  yearsInBusiness: number;
  availability: string;
  aboutYourWork: string;
  identification?: string;
  identificationPublicId?: string;
  selfie?: string;
  selfiePublicId?: string;
  kycVerified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** What the admin list shows for each rental (the "all rentals" list sends the full record) */
export type AdminRental = Rental;

/** The short card the "by vendor" list sends */
export interface VendorRentalPreview {
  _id: string;
  itemName: string;
  category: string;
  description?: string;
  itemPhotos: string[];
  location: string;
  availableFrom: string;
  availableUntil: string;
  rentalPrice: number;
  pricingDuration: string;
  createdAt?: string;
}

interface Paged<T> {
  message: string;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: T[];
}
export type AdminRentalPage = Paged<AdminRental>;
export type VendorRentalPage = Paged<VendorRentalPreview>;
export type AdminKycPage = Paged<AdminRentalKyc>;

const emptyPage = <T>(): Paged<T> => ({
  message: "",
  count: 0,
  total: 0,
  page: 1,
  totalPages: 0,
  data: [],
});

/** The owner profile, or null when the server only sent the id */
export const asKycOwner = (v: AdminRentalKyc["rentalOwnerId"]) =>
  v && typeof v === "object" ? v : null;
/** The owner's user id, whichever shape the server sent */
export const kycOwnerId = (k: Pick<AdminRentalKyc, "rentalOwnerId">) =>
  typeof k.rentalOwnerId === "string" ? k.rentalOwnerId : k.rentalOwnerId?._id ?? "";

const pageOrEmpty = async <T>(load: () => Promise<Paged<T>>) => {
  try {
    return await load();
  } catch (e) {
    if (isApiError(e) && e.status === 404) return emptyPage<T>();
    throw e;
  }
};

interface PageParams {
  page?: number;
  limit?: number;
}
const paging = ({ page = 1, limit = 20 }: PageParams) => ({
  page,
  limit: Math.min(limit, 50),
});

/* -------------------------------- API -------------------------------- */

export const adminRentalApi = {
  /** GET /api/v1/admin/rentals */
  rentals: (p: PageParams = {}) =>
    pageOrEmpty(() =>
      api.get<AdminRentalPage>("/api/v1/admin/rentals", { params: paging(p) }),
    ),

  /** GET /api/v1/admin/rentals/{rentalId} */
  rental: async (id: string): Promise<Rental> =>
    (
      await api.get<{ message: string; data: Rental }>(
        `/api/v1/admin/rentals/${encodeURIComponent(id)}`,
      )
    ).data,

  /** GET /api/v1/admin/ByVendoe/{rentalOwnerId} (the owner's user id, not a rental id) */
  byVendor: (ownerId: string, p: PageParams = {}) =>
    pageOrEmpty(() =>
      api.get<VendorRentalPage>(
        `/api/v1/admin/ByVendoe/${encodeURIComponent(ownerId)}`,
        { params: paging(p) },
      ),
    ),

  /** DELETE /api/v1/admin/delete/{rentalId} with { reason } (the reason is optional) */
  deleteRental: (id: string, reason?: string) =>
    request<{ message: string }>(
      `/api/v1/admin/delete/${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        body: reason?.trim() ? { reason: reason.trim() } : {},
      },
    ),

  /** GET /api/v1/admin/unverified: when there are none the server sends only a message */
  unverifiedKyc: async (): Promise<AdminRentalKyc[]> => {
    try {
      const res = await api.get<{ data?: AdminRentalKyc[] }>("/api/v1/admin/unverified");
      return res.data ?? [];
    } catch (e) {
      if (isApiError(e) && e.status === 404) return [];
      throw e;
    }
  },

  /** GET /api/v1/admin/verified */
  verifiedKyc: (p: PageParams = {}) =>
    pageOrEmpty(() =>
      api.get<AdminKycPage>("/api/v1/admin/verified", { params: paging(p) }),
    ),

  /** GET /api/v1/admin/allRentalKyc: when there are none the server sends only a message */
  allKyc: async (): Promise<AdminRentalKyc[]> => {
    try {
      const res = await api.get<{ data?: AdminRentalKyc[] }>("/api/v1/admin/allRentalKyc");
      return res.data ?? [];
    } catch (e) {
      if (isApiError(e) && e.status === 404) return [];
      throw e;
    }
  },

  /** GET /api/v1/admin/rentalKyc/{kycId} (the KYC record's own id) */
  kyc: async (id: string): Promise<AdminRentalKyc> =>
    (
      await api.get<{ message: string; data: AdminRentalKyc }>(
        `/api/v1/admin/rentalKyc/${encodeURIComponent(id)}`,
      )
    ).data,

  /** PUT /api/v1/admin/updateKyc/{kycId} with { kycVerified }. 409 = already in that state. */
  setKycVerified: (id: string, kycVerified: boolean) =>
    api.put<{ message: string; data: Partial<AdminRentalKyc> }>(
      `/api/v1/admin/updateKyc/${encodeURIComponent(id)}`,
      { kycVerified },
    ),

  /** DELETE /api/v1/admin/kyc/{kycId}: permanent. The owner is told it could not be verified. */
  deleteKyc: (id: string) =>
    api.delete<{ message: string; data: AdminRentalKyc }>(
      `/api/v1/admin/kyc/${encodeURIComponent(id)}`,
    ),
};
