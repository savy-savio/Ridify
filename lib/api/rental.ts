import { isApiError } from "./client";
import { api } from "./http";
import type {
  MessageResponse,
  RentalKyc,
  RentalKycResponse,
  SubmitRentalKycInput,
} from "./types";

/**
 * Rental owner endpoints (need login, only users with the owner role):
 *   POST /api/v1/rental/rentalKyc   submits the KYC (multipart), once per user
 *   GET  /api/v1/rental/getKyc      the signed-in user's own KYC and its status
 *
 * Rental listings (need login):
 *   POST   /api/v1/rental/postRental                 owner with a verified KYC posts a listing (multipart)
 *   PUT    /api/v1/rental/updateRental/{rentalId}    owner edits a listing (multipart, only the fields sent)
 *   GET    /api/v1/rental/ownerRentals/{ownerId}     one owner's listings (paged, 404 when none)
 *   GET    /api/v1/rental/rental/{rentalId}          one listing
 *   GET    /api/v1/rental/allRentals                 every listing (paged, 404 when none)
 *   GET    /api/v1/rental/locationAndCategory        filter by category + location (paged)
 *   DELETE /api/v1/rental/delete/{rentalId}          soft delete
 *   PATCH  /api/v1/rental/archive/{rentalId}         hide a listing
 *   PATCH  /api/v1/rental/unarchive/{rentalId}       show it again
 *
 * The docs do not say which HTTP verb update / delete / archive / unarchive use.
 * PUT, DELETE, PATCH and PATCH are used here (the same as the landlord endpoints).
 * If your backend differs, change the one word in `rentalApi` below.
 */

/** Years in business: the app shows ranges, the server wants a whole number. */
export const YEARS_OPTIONS: Record<string, number> = {
  "Less than 1 year": 0,
  "1-3 years": 1,
  "4-7 years": 4,
  "8-10 years": 8,
  "More than 10 years": 11,
};
export const YEARS_LABELS = Object.keys(YEARS_OPTIONS);

/**
 * Availability: label shown in the app -> value sent to the server.
 * Only "available" appears in the sample. The other two are guesses in the same
 * style: CHECK THEM AGAINST YOUR BACKEND and edit the right-hand side.
 */
export const RENTAL_AVAILABILITY_OPTIONS = [
  { label: "Available immediately", api: "availableImmediately" },
  { label: "Available within 1 week", api: "availableWithinAWeek" },
  { label: "Available within 1 month", api: "availableWithinAMonth" },
  { label: "Open to offers", api: "openToOffer" },
];
export const RENTAL_AVAILABILITY_LABELS = RENTAL_AVAILABILITY_OPTIONS.map(
  (o) => o.label,
);

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

const toFile = (file: { uri: string; name?: string }, fallbackName: string) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "jpg";
  return { uri: file.uri, name, type: MIME[ext] || "image/jpeg" } as any;
};

export const rentalApi = {
  /** POST /api/v1/rental/rentalKyc (multipart) */
  submitKyc: (input: SubmitRentalKycInput) => {
    const form = new FormData();
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("phoneNumber", input.phoneNumber.trim());
    form.append("email", input.email.trim());
    form.append("cityOrLocation", input.cityOrLocation.trim());
    form.append(
      "yearsInBusiness",
      String(YEARS_OPTIONS[input.yearsLabel] ?? 0),
    );
    form.append(
      "availability",
      RENTAL_AVAILABILITY_OPTIONS.find(
        (o) => o.label === input.availabilityLabel,
      )?.api ?? input.availabilityLabel.trim(),
    );
    form.append("aboutYourWork", input.aboutYourWork.trim());
    form.append(
      "identification",
      toFile(input.identification, "identification.jpg"),
    );
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    return api.post<RentalKycResponse>("/api/v1/rental/rentalKyc", form);
  },

  /** GET /api/v1/rental/getKyc. Returns null if the user has no KYC yet. */
  getKyc: async (): Promise<RentalKyc | null> => {
    try {
      const res = await api.get<RentalKycResponse>("/api/v1/rental/getKyc");
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // nothing submitted yet
      throw e;
    }
  },
};

/* ============================ Rental listings ============================ */

export type RentalCategory =
  | "Electronics"
  | "Furniture"
  | "Vehicles"
  | "Tools"
  | "SportsEquipment"
  | "Appliances"
  | "Clothing"
  | "Books"
  | "Other";

/** The owner, when the server fills it in (populate) instead of sending just the id */
export interface RentalOwner {
  _id: string;
  fullName?: string;
  email?: string;
  phoneNumber?: string | number;
}

export interface Rental {
  _id: string;
  /** a plain user id, or the whole owner when the server populates it */
  rentalOwnerId: string | RentalOwner;
  /** other places the server may put the owner's name (used when present) */
  ownerName?: string;
  vendorName?: string;
  itemName: string;
  category: string;
  description: string;
  location: string;
  rentalPrice: number;
  pricingDuration: string;
  refundableSecurityDeposit: number;
  availableFrom: string;
  availableUntil: string;
  itemCondition: string;
  availableFor: string;
  paymentRequirement: string;
  rentalRequirements?: string;
  rentalTerms?: string;
  itemPhotos: string[];
  itemPhotosPublicId?: string[];
  /** the server now sends a list ([] when there is no video), older listings a single link */
  video?: string | string[];
  videoPublicId?: string | string[];
  /** not in the sample responses: used when the server sends it */
  archive?: boolean;
  isDeleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RentalResponse extends MessageResponse {
  /** GET /rental/rental/{id} sends the owner's NAME here ("details"), outside "data" */
  details?: string;
  data: Rental;
}

export interface RentalPageResponse extends MessageResponse {
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: Rental[];
}

const EMPTY_PAGE: RentalPageResponse = {
  message: "",
  count: 0,
  total: 0,
  page: 1,
  totalPages: 0,
  data: [],
};

/**
 * Label shown in the app -> value sent to the server.
 *
 * These now match the backend lists:
 *   DURATION       = hourly, daily, weekly, monthly, yearly
 *   CONDITION      = new, likeNew, good, fair, poor, excellent
 *   AVAILABLE_FOR  = pickup, delivery
 *   PAYMENT_OPTION = fullPaymentUpfront, partialPaymentUpfront, paymentAtPickup, paymentAtDelivery
 * (the left side is what people see, the right side (api) is what is sent)
 */
export interface Option {
  label: string;
  api: string;
}

export const PRICING_DURATION_OPTIONS: Option[] = [
  { label: "Daily", api: "daily" },
  { label: "Weekly", api: "weekly" },
  { label: "Monthly", api: "monthly" },
  { label: "Yearly", api: "yearly" },
];

export const ITEM_CONDITION_OPTIONS: Option[] = [
  { label: "New", api: "new" },
  { label: "Like new", api: "likeNew" },
  { label: "Excellent", api: "excellent" },
  { label: "Good", api: "good" },
  { label: "Fair", api: "fair" },
  { label: "Poor", api: "poor" },
];

export const AVAILABLE_FOR_OPTIONS: Option[] = [
  { label: "Pickup", api: "pickup" },
  { label: "Delivery", api: "delivery" },
];

export const PAYMENT_REQUIREMENT_OPTIONS: Option[] = [
  { label: "Payment at pickup", api: "paymentAtPickup" },
  { label: "Payment at delivery", api: "paymentAtDelivery" },
  { label: "Partial payment upfront", api: "partialPaymentUpfront" },
  { label: "Full payment upfront", api: "fullPaymentUpfront" },
];

export const optionLabels = (options: Option[]) => options.map((o) => o.label);

export const toApiValue = (options: Option[], label: string) =>
  options.find((o) => o.label === label)?.api ?? label.trim();

const prettify = (v: string) =>
  v
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

/** Server value -> label (falls back to a readable version of the value) */
export const toOptionLabel = (options: Option[], value?: string | null) => {
  if (!value) return "";
  const hit = options.find((o) => o.api.toLowerCase() === value.toLowerCase());
  return hit ? hit.label : prettify(value);
};

export interface PickedFile {
  uri: string;
  name?: string;
  mimeType?: string;
}

/** What the listing form collects. Every field is optional so the same shape serves "update". */
export interface RentalListingInput {
  itemName?: string;
  category?: string;
  description?: string;
  location?: string;
  rentalPrice?: string; // commas allowed
  pricingDurationLabel?: string;
  refundableSecurityDeposit?: string; // commas allowed
  /** "YYYY-MM-DD" */
  availableFrom?: string;
  /** "YYYY-MM-DD" */
  availableUntil?: string;
  itemConditionLabel?: string;
  availableForLabel?: string;
  paymentRequirementLabel?: string;
  rentalRequirements?: string;
  rentalTerms?: string;
  /** new photos (when sent they replace all the old ones) */
  photos?: PickedFile[];
  video?: PickedFile | null;
}

/** First day: never earlier than "now" (the server rejects dates in the past) */
const fromIso = (key: string) => {
  const start = new Date(`${key}T00:00:00`).getTime();
  const earliest = Date.now() + 2 * 60 * 1000;
  return new Date(Math.max(start, earliest)).toISOString();
};
/** Last day: the end of that day */
const untilIso = (key: string) => new Date(`${key}T23:59:59`).toISOString();

const buildListingForm = (input: RentalListingInput) => {
  const form = new FormData();
  const text = (key: string, value?: string | number | null) => {
    if (value === undefined || value === null) return;
    const v = String(value).trim();
    if (v !== "") form.append(key, v);
  };
  const money = (v?: string) => v?.replace(/,/g, "").trim();

  text("itemName", input.itemName);
  text("category", input.category);
  text("description", input.description);
  text("location", input.location);
  text("rentalPrice", money(input.rentalPrice));
  if (input.pricingDurationLabel)
    text(
      "pricingDuration",
      toApiValue(PRICING_DURATION_OPTIONS, input.pricingDurationLabel),
    );
  text("refundableSecurityDeposit", money(input.refundableSecurityDeposit));
  if (input.availableFrom) text("availableFrom", fromIso(input.availableFrom));
  if (input.availableUntil)
    text("availableUntil", untilIso(input.availableUntil));
  if (input.itemConditionLabel)
    text(
      "itemCondition",
      toApiValue(ITEM_CONDITION_OPTIONS, input.itemConditionLabel),
    );
  if (input.availableForLabel)
    text(
      "availableFor",
      toApiValue(AVAILABLE_FOR_OPTIONS, input.availableForLabel),
    );
  if (input.paymentRequirementLabel)
    text(
      "paymentRequirement",
      toApiValue(PAYMENT_REQUIREMENT_OPTIONS, input.paymentRequirementLabel),
    );
  text("rentalRequirements", input.rentalRequirements);
  text("rentalTerms", input.rentalTerms);

  // arrays: the same field name is repeated once per photo
  input.photos?.forEach((p, i) =>
    form.append("itemPhotos", toFile(p, `rental-${i + 1}.jpg`)),
  );
  if (input.video?.uri) {
    form.append("video", {
      uri: input.video.uri,
      name: input.video.name || "rental-video.mp4",
      type: input.video.mimeType || "video/mp4",
    } as any);
  }
  return form;
};

const pageOrEmpty = async (load: () => Promise<RentalPageResponse>) => {
  try {
    return await load();
  } catch (e) {
    // "no rentals" comes back as a 404: show an empty list instead of an error
    if (isApiError(e) && e.status === 404) return EMPTY_PAGE;
    throw e;
  }
};

export const rentalListingApi = {
  /** GET /api/v1/rental/locationAndCategory (category "all" = every category) */
  search: ({
    category = "all",
    cityOrState,
    page = 1,
    limit = 20,
  }: {
    category?: string;
    cityOrState?: string;
    page?: number;
    limit?: number;
  }) =>
    pageOrEmpty(() =>
      api.get<RentalPageResponse>("/api/v1/rental/locationAndCategory", {
        params: {
          category,
          cityOrState:
            cityOrState && cityOrState !== "all" ? cityOrState : undefined,
          page,
          limit: Math.min(limit, 50),
        },
      }),
    ),

  /** GET /api/v1/rental/allRentals */
  getAll: ({ page = 1, limit = 20 }: { page?: number; limit?: number } = {}) =>
    pageOrEmpty(() =>
      api.get<RentalPageResponse>("/api/v1/rental/allRentals", {
        params: { page, limit: Math.min(limit, 50) },
      }),
    ),

  /** GET /api/v1/rental/ownerRentals/{rentalOwnerId} */
  getByOwner: (
    ownerId: string,
    { page = 1, limit = 20 }: { page?: number; limit?: number } = {},
  ) =>
    pageOrEmpty(() =>
      api.get<RentalPageResponse>(
        `/api/v1/rental/ownerRentals/${encodeURIComponent(ownerId)}`,
        { params: { page, limit: Math.min(limit, 50) } },
      ),
    ),

  /** GET /api/v1/rental/rental/{rentalId} */
  get: async (id: string): Promise<Rental> => {
    const res = await api.get<RentalResponse>(
      `/api/v1/rental/rental/${encodeURIComponent(id)}`,
    );
    // the owner's name comes beside the listing, so put it on the listing
    const name = typeof res.details === "string" ? res.details.trim() : "";
    return name && !res.data.ownerName
      ? { ...res.data, ownerName: name }
      : res.data;
  },

  /** POST /api/v1/rental/postRental (multipart) */
  post: (input: RentalListingInput) =>
    api.post<RentalResponse>(
      "/api/v1/rental/postRental",
      buildListingForm(input),
    ),

  /** PUT /api/v1/rental/updateRental/{rentalId} (multipart, only the fields you pass) */
  update: (id: string, input: RentalListingInput) =>
    api.put<RentalResponse>(
      `/api/v1/rental/updateRental/${encodeURIComponent(id)}`,
      buildListingForm(input),
    ),

  /** DELETE /api/v1/rental/delete/{rentalId} */
  remove: (id: string) =>
    api.delete<MessageResponse>(
      `/api/v1/rental/delete/${encodeURIComponent(id)}`,
    ),

  /** PATCH /api/v1/rental/archive/{rentalId} */
  archive: (id: string) =>
    api.patch<MessageResponse>(
      `/api/v1/rental/archive/${encodeURIComponent(id)}`,
    ),

  /** PATCH /api/v1/rental/unarchive/{rentalId} */
  unarchive: (id: string) =>
    api.patch<MessageResponse>(
      `/api/v1/rental/unarchive/${encodeURIComponent(id)}`,
    ),
};
