import { isApiError } from "./client";
import { api } from "./http";
import type {
  ArchivedPropertiesResponse,
  LandlordKyc,
  LandlordKycResponse,
  LandlordProperty,
  LandlordPropertySummary,
  MessageResponse,
  MyPropertiesResponse,
  PropertiesByStatusResponse,
  PropertiesPageResponse,
  PropertyListStatus,
  PropertyResponse,
  PropertyViewStats,
  PropertyViewStatsResponse,
  SubmitLandlordKycInput,
  UpdatePropertyInput,
  UploadPropertyInput,
} from "./types";

/* ------------------------------------------------------------------ */
/* App label -> value the server stores.                               */
/* Anything not listed is sent lowercased.                             */
/* ------------------------------------------------------------------ */

const OWNERSHIP_API: Record<string, string> = {
  "Sole owner": "soleOwner",
  "Joint owner": "jointOwner",
  "Family property": "familyProperty",
  "Company / Business": "company",
  "Managing for the owner": "managingForOwner",
};

const PROPERTY_TYPE_API: Record<string, string> = {
  Apartment: "apartment",
  Duplex: "duplex",
  Studio: "studio",
  Bungalow: "bungalow",
  Terrace: "terrace",
  "Self-contain": "selfContain",
  Serviced: "serviced",
  Shop: "shop",
};

/**
 * The server's `category` only accepts: apartment, studio, serviced, shop.
 * It is worked out from the property type the landlord picked.
 */
const CATEGORY_BY_TYPE: Record<string, string> = {
  Apartment: "apartment",
  Studio: "studio",
  Serviced: "serviced",
  Shop: "shop",
};

/** property type label -> server category (anything else counts as an apartment) */
export const categoryFromType = (typeLabel?: string | null) =>
  CATEGORY_BY_TYPE[(typeLabel ?? "").trim()] ?? "apartment";

// The server only accepts "available" and "not available"
const AVAILABILITY_API: Record<string, string> = {
  "Available now": "available",
  "Not available": "not available",
};

// The full list of amenities the server accepts
const AMENITY_API: Record<string, string> = {
  "24/7 Power": "24/7 power",
  Water: "water",
  Pool: "pool",
  Gym: "gym",
  Parking: "parking",
  CCTV: "cctv",
  Furnished: "furnished",
  BQ: "bq",
  Elevator: "elevator",
  Serviced: "serviced",
  WiFi: "wifi",
  Security: "security",
  Playground: "playground",
  Clubhouse: "clubhouse",
  Laundry: "laundry",
  Garden: "garden",
  Balcony: "balcony",
  Fireplace: "fireplace",
  Storage: "storage",
  "Pet friendly": "pet friendly",
};

const toApi = (table: Record<string, string>, label: string) =>
  table[label] ?? label.trim().toLowerCase();

/**
 * Server availability/status -> the label shown in the upload form ("" if unknown).
 * The server may say "available", "unAvailable", "not available", "rented", "sold".
 */
export const availabilityLabel = (value?: string | null) => {
  const v = (value ?? "").replace(/[\s_-]/g, "").toLowerCase();
  if (v === "available") return "Available now";
  if (["notavailable", "unavailable", "rented", "sold"].includes(v)) return "Not available";
  return "";
};

/** Server property type -> the label shown in the upload form ("" if unknown) */
export const propertyTypeLabel = (value?: string | null) =>
  Object.entries(PROPERTY_TYPE_API).find(
    ([, api]) => api.toLowerCase() === (value ?? "").toLowerCase(),
  )?.[0] ?? "";

/** Server amenities -> the labels shown in the upload form (unknown ones are skipped) */
export const amenityLabels = (values?: string[] | null) =>
  (values ?? [])
    .map(
      (v) =>
        Object.entries(AMENITY_API).find(
          ([, api]) => api.toLowerCase() === v.toLowerCase(),
        )?.[0] ?? "",
    )
    .filter(Boolean);

/* ---- status shown on the My listings cards ---- */

export type PropertyStatus = "Available" | "Rented" | "Sold" | "Unavailable";

export const availabilityToStatus = (value?: string | null): PropertyStatus => {
  const v = (value ?? "").replace(/[\s_-]/g, "").toLowerCase();
  if (v === "rented") return "Rented";
  if (v === "sold") return "Sold";
  if (v === "unavailable" || v === "notavailable") return "Unavailable";
  // "available", or nothing sent at all: the listing is live, so don't call it Unavailable
  return "Available";
};

export const statusToAvailability = (status: PropertyStatus) =>
  status.toLowerCase();

/* ------------------------------ helpers ------------------------------ */

/** "21/05/1990" -> "1990-05-21" */
const toIsoDate = (dob: string) => {
  const [d, m, y] = dob.split("/");
  return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
};

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  // videos
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  webm: "video/webm",
  "3gp": "video/3gpp",
  mkv: "video/x-matroska",
  avi: "video/x-msvideo",
};

const toFile = (
  file: { uri: string; name?: string; mimeType?: string },
  fallbackName: string,
  fallbackType = "image/jpeg",
) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  // the phone's own type wins, then the file ending, then the fallback
  return { uri: file.uri, name, type: file.mimeType || MIME[ext] || fallbackType } as any;
};

/** Builds the multipart body. Fields that are undefined or blank are left out. */
const buildPropertyForm = (input: UpdatePropertyInput) => {
  const form = new FormData();
  const text = (key: string, value?: string | number | null) => {
    if (value === undefined || value === null) return;
    const v = String(value).trim();
    if (v !== "") form.append(key, v);
  };

  text("title", input.title);
  if (input.propertyType)
    text("propertyType", toApi(PROPERTY_TYPE_API, input.propertyType));
  // category comes from the property type unless one is passed in
  text(
    "category",
    input.category ??
      (input.propertyType ? categoryFromType(input.propertyType) : undefined),
  );
  text("beds", input.beds);
  text("baths", input.baths);
  text("area", input.area);
  text("description", input.description);
  text("state", input.state);
  text("city", input.city);
  text("streetAddress", input.streetAddress);
  text("rent", input.rent?.replace(/,/g, ""));
  if (input.availability)
    text("availability", toApi(AVAILABILITY_API, input.availability));

  // arrays: the same field name is repeated once per item
  input.amenities?.forEach((a) => form.append("amenities", toApi(AMENITY_API, a)));
  input.gallery?.forEach((g, i) =>
    form.append("gallery", toFile(g, `property-${i + 1}.jpg`)),
  );
  // optional: one video file
  if (input.video?.uri)
    form.append("video", toFile(input.video, "property-video.mp4", "video/mp4"));
  return form;
};

/* -------------------------------- API -------------------------------- */

export const landlordApi = {
  /** POST /api/v1/landlord/landlord-kyc (multipart) */
  submitKyc: (input: SubmitLandlordKycInput) => {
    const form = new FormData();
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("DateOfBirth", toIsoDate(input.dob));
    form.append("HomeAddress", input.homeAddress.trim());
    form.append("city", input.city.trim());
    form.append("propertyAddress", input.propertyAddress.trim());
    form.append("NumberOfProperties", String(input.numberOfProperties));
    form.append("ownershipType", toApi(OWNERSHIP_API, input.ownershipLabel));
    form.append("identification", toFile(input.identification, "identification.jpg"));
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    return api.post<LandlordKycResponse>("/api/v1/landlord/landlord-kyc", form);
  },

  /** GET /api/v1/landlord/getLandLordKyc. Returns null if the user has no KYC yet. */
  getKyc: async (): Promise<LandlordKyc | null> => {
    try {
      const res = await api.get<LandlordKycResponse>(
        "/api/v1/landlord/getLandLordKyc",
      );
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // nothing submitted yet
      throw e;
    }
  },

  /** POST /api/v1/landlord/propertyUpload (multipart) */
  uploadProperty: (input: UploadPropertyInput) =>
    api.post<PropertyResponse>(
      "/api/v1/landlord/propertyUpload",
      buildPropertyForm(input),
    ),

  /** PUT /api/v1/landlord/updateProperty/{propertyId} (multipart, only the fields you pass) */
  updateProperty: (id: string, input: UpdatePropertyInput) =>
    api.put<PropertyResponse>(
      `/api/v1/landlord/updateProperty/${encodeURIComponent(id)}`,
      buildPropertyForm(input),
    ),

  /**
   * GET /api/v1/landlord/getProperties/{landlordId}?page=1&limit=20: the landlord's properties.
   * The server sends them a page at a time, so every page is loaded and joined here.
   * Archived and deleted rows are left out (archived ones have their own tab).
   */
  getProperties: async (landlordId: string): Promise<LandlordPropertySummary[]> => {
    const limit = 20;
    const rows: LandlordPropertySummary[] = [];
    try {
      for (let page = 1; page <= 50; page++) {
        const res = await api.get<MyPropertiesResponse>(
          `/api/v1/landlord/getProperties/${encodeURIComponent(landlordId)}`,
          { params: { page, limit } },
        );
        rows.push(...(res.data ?? []));
        const totalPages = res.totalPages ?? 1;
        if (page >= totalPages || (res.data ?? []).length === 0) break;
      }
    } catch (e) {
      if (isApiError(e) && e.status === 404) return []; // none uploaded yet
      throw e;
    }
    return rows.filter((p) => !p.archive && !p.isDeleted);
  },

  /** GET /api/v1/landlord/getSingleProperty/{propertyId}: the full record */
  getProperty: async (id: string): Promise<LandlordProperty> => {
    const res = await api.get<PropertyResponse>(
      `/api/v1/landlord/getSingleProperty/${encodeURIComponent(id)}`,
    );
    return res.data;
  },

  /** PATCH /api/v1/landlord/archive/{propertyId} */
  archiveProperty: (id: string) =>
    api.patch<MessageResponse>(
      `/api/v1/landlord/archive/${encodeURIComponent(id)}`,
    ),

  /** PATCH /api/v1/landlord/unarchive/{propertyId} */
  unarchiveProperty: (id: string) =>
    api.patch<MessageResponse>(
      `/api/v1/landlord/unarchive/${encodeURIComponent(id)}`,
    ),

  /**
   * PATCH /api/v1/landlord/changeStatus/{propertyId}
   * Sends { status: "available" | "rented" | "sold" | "unavailable" }.
   * If your backend expects a different body (e.g. { availability }), change it here.
   */
  changePropertyStatus: (id: string, status: PropertyStatus) =>
    api.patch<MessageResponse>(
      `/api/v1/landlord/changeStatus/${encodeURIComponent(id)}`,
      { status: statusToAvailability(status) },
    ),

  /**
   * GET /api/v1/landlord/getByStatus?status=available
   * If your backend reads the status from somewhere else, change it here.
   */
  getPropertiesByStatus: async (
    status: PropertyStatus,
  ): Promise<LandlordPropertySummary[]> => {
    try {
      const res = await api.get<PropertiesByStatusResponse>(
        "/api/v1/landlord/getByStatus",
        { params: { status: statusToAvailability(status) } },
      );
      return res.data ?? [];
    } catch (e) {
      if (isApiError(e) && e.status === 404) return []; // none with this status
      throw e;
    }
  },

  /**
   * GET /api/v1/landlord/getAllByStatus?status=available&page=1&limit=20
   * One page at a time (limit is capped at 50 by the server).
   */
  getAllByStatus: async ({
    status,
    page = 1,
    limit = 20,
  }: {
    status: PropertyListStatus;
    page?: number;
    limit?: number;
  }): Promise<PropertiesPageResponse> => {
    try {
      return await api.get<PropertiesPageResponse>(
        "/api/v1/landlord/getAllByStatus",
        { params: { status, page, limit: Math.min(limit, 50) } },
      );
    } catch (e) {
      if (isApiError(e) && e.status === 404) {
        // none with this status: an empty page
        return { message: "", count: 0, total: 0, page: 1, totalPages: 0, data: [] };
      }
      throw e;
    }
  },

  /** GET /api/v1/landlord/viewStats/{propertyId}: views for one property */
  getViewStats: async (id: string): Promise<PropertyViewStats> => {
    const res = await api.get<PropertyViewStatsResponse>(
      `/api/v1/landlord/viewStats/${encodeURIComponent(id)}`,
    );
    return res.data;
  },

  /** DELETE /api/v1/landlord/deleteProperty/{propertyId} */
  deleteProperty: (id: string) =>
    api.delete<MessageResponse>(
      `/api/v1/landlord/deleteProperty/${encodeURIComponent(id)}`,
    ),

  /** GET /api/v1/landlord/getArchivedProperties */
  getArchivedProperties: async (): Promise<LandlordPropertySummary[]> => {
    try {
      const res = await api.get<ArchivedPropertiesResponse>(
        "/api/v1/landlord/getArchivedProperties",
      );
      return res.data ?? [];
    } catch (e) {
      if (isApiError(e) && e.status === 404) return []; // nothing archived yet
      throw e;
    }
  },
};