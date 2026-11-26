import { isApiError } from "./client";
import { api } from "./http";
import type { ArtisanCategory, ArtisansByCategoryResponse } from "./types";

export const userArtisanApi = {
  /**
   * GET /api/v1/user/getArtisansByCategory?categoryForArtisan=Plumber&page=1&limit=20
   * One page at a time (limit is capped at 50 by the server).
   */
  getByCategory: async ({
    category,
    page = 1,
    limit = 20,
  }: {
    category: ArtisanCategory;
    page?: number;
    limit?: number;
  }): Promise<ArtisansByCategoryResponse> => {
    try {
      return await api.get<ArtisansByCategoryResponse>(
        "/api/v1/user/getArtisansByCategory",
        { params: { categoryForArtisan: category, page, limit: Math.min(limit, 50) } },
      );
    } catch (e) {
      if (isApiError(e) && e.status === 404) {
        // none in this category: an empty page
        return { message: "", count: 0, total: 0, page: 1, totalPages: 0, data: [] };
      }
      throw e;
    }
  },

  /**
   * GET /api/v1/user/getArtisanByLocation?cityOrState=ikeja&page=1&limit=20
   * Search artisans by city or state (every category).
   */
  searchByLocation: async ({
    term,
    page = 1,
    limit = 20,
  }: {
    term: string;
    page?: number;
    limit?: number;
  }): Promise<ArtisansByCategoryResponse> => {
    try {
      return await api.get<ArtisansByCategoryResponse>(
        "/api/v1/user/getArtisanByLocation",
        { params: { cityOrState: term.trim(), page, limit: Math.min(limit, 50) } },
      );
    } catch (e) {
      if (isApiError(e) && e.status === 404) {
        // no matches: an empty page
        return { message: "", count: 0, total: 0, page: 1, totalPages: 0, data: [] };
      }
      throw e;
    }
  },
};