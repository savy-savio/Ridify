import { allImages, allVideos } from "../image";
import { isApiError } from "./client";
import { api } from "./http";
import type {
  CategoryProperty,
  DashboardArtisan,
  DashboardData,
  DashboardProperty,
  JobPost,
  PropertiesByCategoryResponse,
  PropertiesBySearchResponse,
  PropertyCategory,
  RawDashboardArtisan,
  UserDashboardResponse,
} from "./types";

/**
 * The server sends the full record for each row (rent as text, gallery as a list inside a list).
 * Clean it up once here so every screen (home list, search, details) gets the same shape:
 *   - price: a number (from rent, or the old "price" field)
 *   - gallery: one flat list of image links
 */
const normalizeRow = (row: CategoryProperty): CategoryProperty => {
  const n = Number(String(row.rent ?? row.price ?? "").replace(/,/g, ""));
  return {
    ...row,
    price: Number.isFinite(n) ? n : 0,
    gallery: allImages(row.gallery),
    video: allVideos(row.video),
  };
};

/** Same clean-up for a dashboard home: one flat list of photos and one flat list of videos */
const normalizeDashboardRow = (row: DashboardProperty): DashboardProperty => ({
  ...row,
  gallery: allImages(row.gallery),
  video: allVideos(row.video),
});

const normalizeDashboardArtisan = (
  row: RawDashboardArtisan,
): DashboardArtisan => {
  // artisanId is the plain id, or { _id, fullName }: keep the id here and the name beside it
  const owner = row.artisanId;
  const isObj = !!owner && typeof owner === "object";
  return {
    ...row,
    artisanId: isObj
      ? (owner as { _id?: string })._id
      : (owner as string | undefined),
    artisanName: isObj
      ? (owner as { fullName?: string }).fullName
      : row.artisanName,
    photos: allImages(row.photos),
    video: allVideos(row.video),
  };
};

/** Reads { _id, fullName } (a populated owner) into the names map */
const addOwnerName = (names: Record<string, string>, owner: unknown) => {
  if (!owner || typeof owner !== "object") return;
  const o = owner as { _id?: unknown; fullName?: unknown };
  if (
    typeof o._id === "string" &&
    typeof o.fullName === "string" &&
    o.fullName.trim()
  ) {
    names[o._id] = o.fullName.trim();
  }
};

/**
 * user id -> name, taken from the dashboard:
 *   properties[].landLordId, rentals[].rentalOwnerId, services[].artisanId,
 *   jobs[].posterId (each is { _id, fullName }) and artisans[] (artisanId + fullLegalName)
 */
const collectNames = (...sources: unknown[]): Record<string, string> => {
  const names: Record<string, string> = {};
  const owners: [string, string][] = [
    ["properties", "landLordId"],
    ["rentals", "rentalOwnerId"],
    ["services", "artisanId"],
    ["jobs", "posterId"],
  ];
  for (const src of sources) {
    if (!src || typeof src !== "object" || Array.isArray(src)) continue;
    const bag = src as Record<string, unknown>;
    for (const [list, key] of owners) {
      const rows = bag[list];
      if (!Array.isArray(rows)) continue;
      for (const row of rows)
        addOwnerName(names, (row as Record<string, unknown>)?.[key]);
    }
    if (Array.isArray(bag.artisans)) {
      for (const a of bag.artisans as {
        artisanId?: unknown;
        fullLegalName?: unknown;
      }[]) {
        if (
          typeof a?.artisanId === "string" &&
          typeof a.fullLegalName === "string" &&
          a.fullLegalName.trim()
        ) {
          names[a.artisanId] ||= a.fullLegalName.trim();
        }
      }
    }
  }
  return names;
};

const normalizePage = (
  res: PropertiesByCategoryResponse,
): PropertiesByCategoryResponse => ({
  ...res,
  data: (res.data ?? []).map(normalizeRow),
});

const emptyPage = {
  message: "",
  count: 0,
  total: 0,
  page: 1,
  totalPages: 0,
  data: [],
};

export const userPropertyApi = {
  /** GET /api/v1/user/dashboard: homes, jobs and artisans for the dashboards */
  getDashboard: async (): Promise<UserDashboardResponse> => {
    try {
      const res = await api.get<UserDashboardResponse>(
        "/api/v1/user/dashboard",
      );

      // `data` is now an object { properties, jobs, artisans }.
      // Older answers sent a list instead (homes for findAHome, job posts for findWork).
      const raw = res.data as unknown;
      const isList = Array.isArray(raw);
      const obj: DashboardData =
        !isList && raw && typeof raw === "object" ? (raw as DashboardData) : {};
      const isWork = res.type === "findWork";

      const homesRaw = isList
        ? isWork
          ? (res.properties ?? [])
          : (raw as DashboardProperty[])
        : (obj.properties ?? res.properties ?? []);
      const jobsRaw: JobPost[] = isList
        ? isWork
          ? (raw as JobPost[])
          : (res.jobs ?? [])
        : (obj.jobs ?? res.jobs ?? []);
      // the rental dashboard sends the artisans' SERVICES in `services` (and their KYC records in `artisans`)
      const artisansRaw = (obj.services ??
        obj.artisans ??
        res.artisans ??
        []) as RawDashboardArtisan[];

      const homes = homesRaw.map(normalizeDashboardRow);
      const names = collectNames(obj, res, {
        properties: homesRaw,
        jobs: jobsRaw,
      });
      return {
        ...res,
        names,
        data: homes,
        properties: homes,
        homes,
        jobs: jobsRaw,
        artisans: artisansRaw.map(normalizeDashboardArtisan),
      };
    } catch (e) {
      if (isApiError(e) && e.status === 404) {
        // nothing to show yet
        return {
          message: "",
          type: "findAHome",
          count: 0,
          data: [],
          artisans: [],
          properties: [],
          jobs: [],
          homes: [],
          names: {},
        };
      }
      throw e;
    }
  },

  /**
   * GET /api/v1/user/getPropertiesByCategory?category=apartment&page=1&limit=20
   * One page at a time (limit is capped at 50 by the server).
   */
  getByCategory: async ({
    category,
    page = 1,
    limit = 20,
  }: {
    category: PropertyCategory;
    page?: number;
    limit?: number;
  }): Promise<PropertiesByCategoryResponse> => {
    try {
      const res = await api.get<PropertiesByCategoryResponse>(
        "/api/v1/user/getPropertiesByCategory",
        { params: { category, page, limit: Math.min(limit, 50) } },
      );
      return normalizePage(res);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyPage; // none in this category
      throw e;
    }
  },

  /**
   * GET /api/v1/user/getByLocation?cityOrStateOrName=ikeja&page=1&limit=20
   * Search by city, state or property name.
   */
  searchByLocation: async ({
    term,
    page = 1,
    limit = 20,
  }: {
    term: string;
    page?: number;
    limit?: number;
  }): Promise<PropertiesBySearchResponse> => {
    try {
      const res = await api.get<PropertiesBySearchResponse>(
        "/api/v1/user/getByLocation",
        {
          params: {
            cityOrStateOrName: term.trim(),
            page,
            limit: Math.min(limit, 50),
          },
        },
      );
      return normalizePage(res);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyPage; // no matches
      throw e;
    }
  },

  /**
   * GET /api/v1/user/getByCategoryAndLocation?cityOrStateOrName=ikeja&category=apartment
   * Search by city, state or name, inside one category.
   */
  searchByCategoryAndLocation: async ({
    term,
    category,
    page = 1,
    limit = 20,
  }: {
    term: string;
    category: PropertyCategory;
    page?: number;
    limit?: number;
  }): Promise<PropertiesBySearchResponse> => {
    try {
      const res = await api.get<PropertiesBySearchResponse>(
        "/api/v1/user/getByCategoryAndLocation",
        {
          params: {
            cityOrStateOrName: term.trim(),
            category,
            page,
            limit: Math.min(limit, 50),
          },
        },
      );
      return normalizePage(res);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyPage; // no matches
      throw e;
    }
  },
};
