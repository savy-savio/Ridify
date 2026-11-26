import { isApiError } from "./client";
import { api } from "./http";
import { allImages, allVideos } from "../image";
import type {
  OneSavedResponse,
  SavedListResponse,
  SavedRecord,
  SavePropertyResponse,
  UnsavePropertyResponse,
} from "./types";

/**
 * The server sends the full property inside each saved record
 * (rent as text, gallery as a list of links). Clean it up once here so the
 * Saved screen gets a number price and one flat list of photos.
 */
const normalizeSaved = (record: SavedRecord): SavedRecord => {
  const p = record.property;
  const n = Number(String(p.rent ?? p.price ?? "").replace(/,/g, ""));
  return {
    ...record,
    property: {
      ...p,
      price: Number.isFinite(n) ? n : 0,
      gallery: allImages(p.gallery),
      video: allVideos(p.video),
    },
  };
};

export const savedApi = {
  /** POST /api/v1/saved/saveProperty/{propertyId} */
  saveProperty: (propertyId: string) =>
    api.post<SavePropertyResponse>(
      `/api/v1/saved/saveProperty/${encodeURIComponent(propertyId)}`,
    ),

  /** DELETE /api/v1/saved/unSaveProperty/{propertyId} */
  unsaveProperty: (propertyId: string) =>
    api.delete<UnsavePropertyResponse>(
      `/api/v1/saved/unSaveProperty/${encodeURIComponent(propertyId)}`,
    ),

  /** GET /api/v1/saved/getAllSaved: everything the signed-in user saved */
  getAllSaved: async (): Promise<SavedRecord[]> => {
    try {
      const res = await api.get<SavedListResponse>("/api/v1/saved/getAllSaved");
      // a saved property that was deleted comes back with property: null
      return (res.data ?? []).filter((r) => !!r.property).map(normalizeSaved);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return []; // nothing saved yet
      throw e;
    }
  },

  /** GET /api/v1/saved/getOneSaved/{propertyId}. Returns null if it isn't saved. */
  getOneSaved: async (propertyId: string): Promise<SavedRecord | null> => {
    try {
      const res = await api.get<OneSavedResponse>(
        `/api/v1/saved/getOneSaved/${encodeURIComponent(propertyId)}`,
      );
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // not saved
      throw e;
    }
  },
};