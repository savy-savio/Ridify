import { isApiError } from "./client";
import { api } from "./http";
import { toAvailabilityApi, toTradeApi } from "./values";
import type {
  ArtisanApplication,
  ArtisanApplicationResponse,
  ArtisanApplicationsResponse,
  ArtisanApplicationUpdateResponse,
  ApplicationClient,
  ArtisanKyc,
  ArtisanKycResponse,
  ArtisanServiceResponse,
  CreateServiceRequestInput,
  MyServiceRequest,
  MyServiceRequestResponse,
  MyServiceRequestsResponse,
  RequestedArtisan,
  ServiceRequestResponse,
  SubmitArtisanKycInput,
  UpdateApplicationStatusInput,
  UploadArtisanServiceInput,
} from "./types";

/* ------------------------------------------------------------------ */
/* Primary trade and availability: the label -> server value lists    */
/* live in ./values.ts (TRADE_OPTIONS and AVAILABILITY_OPTIONS).      */
/* ------------------------------------------------------------------ */

/** The server wants a whole number, the app shows ranges. */
const EXPERIENCE_YEARS: Record<string, number> = {
  "Less than 1 year": 0,
  "1-3 years": 1,
  "4-7 years": 4,
  "8-10 years": 8,
  "More than 10 years": 11,
};

/**
 * Service upload: app value -> what the server stores.
 * Only "Full time" (engagement) and "daily" (rateType) appear in the sample
 * response. The rest are best guesses in the same style: CHECK THEM AGAINST
 * YOUR BACKEND and edit the right-hand side.
 */
const ENGAGEMENT_API: Record<string, string> = {
  gig: "Gig",
  contract: "Contract",
  "part-time": "Part time",
  "full-time": "Full time",
};

const RATE_TYPE_API: Record<string, string> = {
  "/job": "per job",
  "/hour": "hourly",
  "/day": "daily",
  "/week": "weekly",
  "/month": "monthly",
};

/**
 * The status text sent when the artisan answers a service request.
 * Only "declined" is confirmed by the sample request. "accepted" is a guess
 * (the inspection endpoints use the same pair): CHECK IT AGAINST YOUR BACKEND.
 */
export const APPLICATION_ACTION = {
  accept: "accepted",
  decline: "declined",
} as const;

const toYears = (label: string) => EXPERIENCE_YEARS[label] ?? 0;

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  mp4: "video/mp4",
  mov: "video/quicktime",
  m4v: "video/x-m4v",
};

const toFile = (
  file: { uri: string; name?: string; mimeType?: string },
  fallbackName: string,
) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "jpg";
  // the phone's own type wins, then the file ending, then jpeg
  return { uri: file.uri, name, type: file.mimeType || MIME[ext] || "image/jpeg" } as any;
};

export const MAX_SERVICE_PHOTOS = 5;

const emptyApplications: ArtisanApplicationsResponse = {
  message: "",
  count: 0,
  data: [],
};

/** The client who sent the request, or null when the server only sent their id */
export const asClient = (
  v: ArtisanApplication["userId"],
): ApplicationClient | null => (v && typeof v === "object" ? v : null);

/** Newest request first */
export const sortNewestApplications = (list: ArtisanApplication[]) =>
  [...list].sort(
    (a, b) =>
      new Date(b.createdAt ?? b.preferredDate).getTime() -
      new Date(a.createdAt ?? a.preferredDate).getTime(),
  );

/** The artisan a request was sent to, or null when the server only sent their id */
export const asArtisan = (
  v: MyServiceRequest["artisanId"],
): RequestedArtisan | null => (v && typeof v === "object" ? v : null);

/** Newest request first (for the requests the user sent) */
export const sortNewestMyRequests = (list: MyServiceRequest[]) =>
  [...list].sort(
    (a, b) =>
      new Date(b.createdAt ?? b.preferredDate).getTime() -
      new Date(a.createdAt ?? a.preferredDate).getTime(),
  );

const emptyMyRequests: MyServiceRequestsResponse = {
  message: "",
  count: 0,
  data: [],
};

export const artisanApi = {
  /** POST /api/v1/artisan/artisanKyc (multipart) */
  submitKyc: (input: SubmitArtisanKycInput) => {
    const form = new FormData();
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("phoneNumber", input.phoneNumber.trim());
    form.append("email", input.email.trim());
    form.append("cityOrLocation", input.cityOrLocation.trim());
    form.append("primaryTrade", toTradeApi(input.primaryTrade));
    form.append("yearsOfExperience", String(toYears(input.experienceLabel)));
    form.append("availability", toAvailabilityApi(input.availabilityLabel));
    form.append("aboutYourWork", input.aboutYourWork.trim());
    form.append("identification", toFile(input.identification, "identification.jpg"));
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    return api.post<ArtisanKycResponse>("/api/v1/artisan/artisanKyc", form);
  },

  /** GET /api/v1/artisan/getArtisanKyc. Returns null if the user has no KYC yet. */
  getKyc: async (): Promise<ArtisanKyc | null> => {
    try {
      const res = await api.get<ArtisanKycResponse>(
        "/api/v1/artisan/getArtisanKyc",
      );
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // nothing submitted yet
      throw e;
    }
  },

  /**
   * POST /api/v1/artisan/myservices (multipart)
   * The category is not sent: the server fills it in from the artisan's KYC.
   */
  uploadService: (input: UploadArtisanServiceInput) => {
    const rate = Number(String(input.rate).replace(/,/g, ""));
    const form = new FormData();
    form.append("service", input.service.trim());
    form.append(
      "engagement",
      ENGAGEMENT_API[input.engagement] ?? input.engagement.trim(),
    );
    form.append("description", input.description.trim());
    form.append("area", input.area.trim());
    form.append("cityState", input.cityState.trim());
    form.append("rate", String(rate));
    form.append(
      "rateType",
      RATE_TYPE_API[input.rateUnit] ??
        input.rateUnit.replace("/", "").trim().toLowerCase(),
    );
    // the server wants one comma-separated string, so commas inside an item are removed
    form.append(
      "whatsIncluded",
      input.whatsIncluded
        .map((item) => item.replace(/,/g, " ").replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join(","),
    );
    // array: the same field name is repeated once per photo
    input.photos
      .slice(0, MAX_SERVICE_PHOTOS)
      .forEach((p, i) => form.append("photos", toFile(p, `service-${i + 1}.jpg`)));
          // optional: one video of the work
    if (input.video) form.append("video", toFile(input.video, "service-video.mp4"));
    return api.post<ArtisanServiceResponse>("/api/v1/artisan/myservices", form);
  },

  /**
   * POST /api/v1/artisan/createApplication/{artisanId}
   * The artisan id is in the address, the body only has the date, time and message.
   */
  createApplication: (input: CreateServiceRequestInput) =>
    api.post<ServiceRequestResponse>(
      `/api/v1/artisan/createApplication/${encodeURIComponent(input.artisanId)}`,
      {
        preferredDate: input.preferredDate,
        preferredTime: input.preferredTime,
        message: input.message.trim(),
      },
    ),

  /** GET /api/v1/artisan/getArtisanApplications: requests sent to the signed-in artisan */
  getApplications: async (): Promise<ArtisanApplicationsResponse> => {
    try {
      return await api.get<ArtisanApplicationsResponse>(
        "/api/v1/artisan/getArtisanApplications",
      );
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyApplications; // none yet
      throw e;
    }
  },

  /** GET /api/v1/artisan/getArtisanInspection/{applicationId}: one request sent to the signed-in artisan */
  getApplication: (id: string) =>
    api.get<ArtisanApplicationResponse>(
      `/api/v1/artisan/getArtisanInspection/${encodeURIComponent(id)}`,
    ),

  /** GET /api/v1/artisan/getUsersRequests: the service requests the signed-in user sent */
  getMyRequests: async (): Promise<MyServiceRequestsResponse> => {
    try {
      return await api.get<MyServiceRequestsResponse>(
        "/api/v1/artisan/getUsersRequests",
      );
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyMyRequests; // none yet
      throw e;
    }
  },

  /** GET /api/v1/artisan/getUserApplication/{applicationId}: one request the signed-in user sent */
  getMyRequest: (id: string) =>
    api.get<MyServiceRequestResponse>(
      `/api/v1/artisan/getUserApplication/${encodeURIComponent(id)}`,
    ),

  /**
   * PATCH /api/v1/artisan/updateApplication/{applicationId}
   * Accept or decline a request. The reason is only sent when there is one.
   */
  updateApplication: (id: string, input: UpdateApplicationStatusInput) =>
    api.patch<ArtisanApplicationUpdateResponse>(
      `/api/v1/artisan/updateApplication/${encodeURIComponent(id)}`,
      {
        status: input.status,
        ...(input.declineReason?.trim()
          ? { declineReason: input.declineReason.trim() }
          : {}),
      },
    ),
};