import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import {
  allImages,
  allVideos,
  mediaFromRecord,
  playableVideo,
} from "../../image";
import { isApiError } from "../client";
import { amenityLabels, landlordApi } from "../landlord";
import type { CategoryProperty, SavedRecord } from "../types";
import { useUserDashboard } from "./userProperties";

/** What the details screen shows. Only id, title, location and price are always present. */
export interface PropertyView {
  id: string;
  title: string;
  location: string;
  price: number;
  type?: string;
  images: string[];
  /** links to the property video(s), empty when there is none */
  videos: string[];
  beds?: number;
  baths?: number;
  area?: number;
  description?: string;
  amenities: string[];
  /** e.g. "Available", "Rented" (only known when the full record or list row has it) */
  status?: string;
  /** the landlord's USER id (used to open a chat with them) */
  landlordId?: string;
  /** the landlord's name, when the server sent the full owner record */
  landlordName?: string;
  /** true when only the basics are known (the full record could not be loaded) */
  partial: boolean;
}

/** A full property record, from getSingleProperty or the dashboard (loosely typed: the server sends text for numbers) */
interface FullProperty {
  _id: string;
  title: string;
  city?: string;
  state?: string;
  rent?: string | number;
  propertyType?: string;
  category?: string;
  gallery?: unknown;
  images?: unknown; // other names the server may use for the photos
  photos?: unknown;
  video?: unknown;
  beds?: number | string;
  baths?: number | string;
  area?: number | string;
  description?: string;
  amenities?: string[];
  isDeleted?: boolean;
  status?: string;
  /** the owner: either just the id text, or the full user record */
  landLordId?: { _id?: string; fullName?: string } | string | null;
}

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const toNumber = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const optNumber = (v: unknown) => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(String(v).replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : undefined;
};
/** "unAvailable" -> "Unavailable", "available" -> "Available" */
const statusLabel = (s?: string) => {
  if (!s) return undefined;
  const clean = s.replace(/[\s_-]/g, "").toLowerCase();
  if (clean === "unavailable" || clean === "notavailable") return "Unavailable";
  return titleCase(clean);
};
const landlordOf = (v: FullProperty["landLordId"]) => ({
  landlordId: (v && typeof v === "object" ? v._id : v) || undefined,
  landlordName:
    (v && typeof v === "object" ? v.fullName : undefined) || undefined,
});
const place = (city?: string, state?: string) =>
  [city, state].filter(Boolean).join(", ");

const fromFull = (p: FullProperty): PropertyView => {
  let images = allImages([p.gallery, p.images, p.photos]);
  let videos = allVideos(p.video);
  if (images.length === 0 || videos.length === 0) {
    // the links are not where we expect them: search the whole record
    const found = mediaFromRecord(p);
    if (images.length === 0) images = found.images;
    if (videos.length === 0) videos = found.videos;
  }
  return {
    id: p._id,
    title: p.title,
    location: place(p.city, p.state),
    price: toNumber(p.rent),
    type: p.propertyType
      ? titleCase(p.propertyType)
      : p.category
        ? titleCase(p.category)
        : undefined,
    images,
    videos: videos.map(playableVideo),
    beds: optNumber(p.beds),
    baths: optNumber(p.baths),
    area: optNumber(p.area),
    description: p.description,
    amenities: (p.amenities ?? []).map(
      (a) => amenityLabels([a])[0] ?? titleCase(a),
    ),
    status: statusLabel(p.status),
    ...landlordOf(p.landLordId),
    partial: false,
  };
};

/** true when a list row already carries the photos / details (not just id, title, price) */
const hasFullDetails = (p: {
  gallery?: unknown;
  video?: unknown;
  description?: string;
  beds?: unknown;
}) =>
  allImages(p.gallery).length > 0 ||
  allVideos(p.video).length > 0 ||
  !!p.description ||
  p.beds != null;

const fromBasics = (p: {
  _id: string;
  title: string;
  city?: string;
  state?: string;
  price?: number | string;
  rent?: number | string;
  category?: string;
  status?: string;
}): PropertyView => ({
  id: p._id,
  title: p.title,
  location: place(p.city, p.state),
  price: toNumber(p.rent ?? p.price),
  type: p.category ? titleCase(p.category) : undefined,
  images: [],
  videos: [],
  amenities: [],
  status: statusLabel(p.status),
  partial: true,
});

export const propertyKey = (id: string) => ["property", id] as const;

/**
 * Finds one property for the details screen.
 *   1. GET /api/v1/landlord/getSingleProperty/{id}: the full record (also counts a view)
 *   2. if that fails: the home dashboard (full record), then anything already
 *      loaded from category / search results or the Saved list (basics only)
 */
export const usePropertyDetails = (id?: string) => {
  const qc = useQueryClient();
  const hasToken = useAuthStore((s) => !!s.token);

  const single = useQuery({
    queryKey: propertyKey(id ?? ""),
    queryFn: () => landlordApi.getProperty(id as string),
    enabled: hasToken && !!id,
    retry: (count, error) =>
      !(isApiError(error) && [401, 403, 404].includes(error.status)) &&
      count < 2,
  });

  // the dashboard is needed when the single-property call failed, or when it
  // worked but came back without any photo or video
  const singleHasNoMedia =
    !!single.data &&
    (() => {
      const found = mediaFromRecord(single.data);
      return (
        allImages([
          (single.data as unknown as FullProperty).gallery,
          (single.data as unknown as FullProperty).images,
          (single.data as unknown as FullProperty).photos,
        ]).length === 0 &&
        allVideos((single.data as unknown as FullProperty).video).length ===
          0 &&
        found.images.length === 0 &&
        found.videos.length === 0
      );
    })();
  // the single-property record often has the owner as a plain id (no name): the dashboard has it
  const singleHasNoOwnerName =
    !!single.data &&
    !landlordOf((single.data as unknown as FullProperty).landLordId)
      .landlordName;
  const dashboard = useUserDashboard(
    single.isError || singleHasNoMedia || singleHasNoOwnerName,
  );

  let view: PropertyView | null = null;
  let removed = false;

  if (single.data) {
    const full = single.data as unknown as FullProperty;
    if (full.isDeleted)
      removed = true; // deleted listings are not shown to renters
    else view = fromFull(full);
  }

  if (!view && !removed && id) {
    const fromDash = (dashboard.data?.homes ?? []).find((p) => p._id === id);
    if (fromDash && !fromDash.isDeleted)
      view = fromFull(fromDash as unknown as FullProperty);
  }

  if (!view && !removed && id) {
    // category and search results are pages of CategoryProperty rows
    const lists = [
      ...qc.getQueriesData<{ pages: { data: CategoryProperty[] }[] }>({
        queryKey: ["user", "propertiesByCategory"],
      }),
      ...qc.getQueriesData<{ pages: { data: CategoryProperty[] }[] }>({
        queryKey: ["user", "propertySearch"],
      }),
    ];
    for (const [, data] of lists) {
      const row = data?.pages
        ?.flatMap((pg) => pg.data)
        .find((p) => p._id === id);
      if (row) {
        // the server now sends the full record in these lists, so use it as is
        view = hasFullDetails(row)
          ? fromFull(row as unknown as FullProperty)
          : fromBasics(row);
        break;
      }
    }
  }

  if (!view && !removed && id) {
    const saved = qc.getQueryData<SavedRecord[]>(["saved", "all"]);
    const rec = saved?.find((r) => r.property._id === id);
    if (rec) view = fromBasics(rec.property);
  }

  // The record we found has no photos or videos: borrow them from the same
  // property in the dashboard or in the category / search lists.
  if (
    view &&
    !removed &&
    id &&
    view.images.length === 0 &&
    view.videos.length === 0
  ) {
    const rows: FullProperty[] = [
      ...(dashboard.data?.homes ?? []).map((p) => p as unknown as FullProperty),
      ...[
        ...qc.getQueriesData<{ pages: { data: CategoryProperty[] }[] }>({
          queryKey: ["user", "propertiesByCategory"],
        }),
        ...qc.getQueriesData<{ pages: { data: CategoryProperty[] }[] }>({
          queryKey: ["user", "propertySearch"],
        }),
      ].flatMap(([, d]) =>
        (d?.pages ?? [])
          .flatMap((pg) => pg.data)
          .map((p) => p as unknown as FullProperty),
      ),
    ];
    const row = rows.find((p) => p._id === id);
    if (row) {
      const images = allImages([row.gallery, row.images, row.photos]);
      const videos = allVideos(row.video).map(playableVideo);
      if (images.length > 0 || videos.length > 0)
        view = { ...view, images, videos };
    }
  }

  // the landlord's name: from the record, else from the dashboard (by the landlord's id)
  if (view && !removed && view.landlordId && !view.landlordName) {
    const name = dashboard.data?.names?.[view.landlordId];
    if (name) view = { ...view, landlordName: name };
  }
  const notFound =
    single.isError && isApiError(single.error) && single.error.status === 404;

  return {
    property: view,
    isLoading:
      !view &&
      !removed &&
      (single.isLoading || (single.isError && dashboard.isLoading)),
    // a real failure (not "doesn't exist"), and nothing else knows the property
    isError:
      !view && !removed && !notFound && single.isError && dashboard.isError,
    error: single.error ?? dashboard.error,
    /** why getSingleProperty failed (null when it worked) */
    detailError: single.isError ? single.error : null,
    refetch: () => {
      single.refetch();
      if (single.isError) dashboard.refetch();
    },
  };
};
