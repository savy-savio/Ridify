import { isApiError } from "./client";
import { api } from "./http";
import { allImages, allVideos } from "../image";
import type {
  CategoryProperty,
  DashboardData,
  JobPost,
  PropertiesByCategoryResponse,
  PropertiesBySearchResponse,
  PropertyCategory,
  DashboardArtisan,
  DashboardProperty,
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

const normalizeDashboardArtisan = (row: DashboardArtisan): DashboardArtisan => ({
  ...row,
  photos: allImages(row.photos),
  video: allVideos(row.video),
});

const normalizePage = (
  res: PropertiesByCategoryResponse,
): PropertiesByCategoryResponse => ({
  ...res,
  data: (res.data ?? []).map(normalizeRow),
});

const emptyPage = { message: "", count: 0, total: 0, page: 1, totalPages: 0, data: [] };

export const userPropertyApi = {
  /** GET /api/v1/user/dashboard: homes, jobs and artisans for the dashboards */
  getDashboard: async (): Promise<UserDashboardResponse> => {
    try {
      const res = await api.get<UserDashboardResponse>("/api/v1/user/dashboard");

      // `data` is now an object { properties, jobs, artisans }.
      // Older answers sent a list instead (homes for findAHome, job posts for findWork).
      const raw = res.data as unknown;
      const isList = Array.isArray(raw);
      const obj: DashboardData = !isList && raw && typeof raw === "object" ? (raw as DashboardData) : {};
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
      const artisansRaw = obj.artisans ?? res.artisans ?? [];

      const homes = homesRaw.map(normalizeDashboardRow);
      return {
        ...res,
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