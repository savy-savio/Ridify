/**
 * Rental request endpoints (all need login: the token is sent automatically).
 *
 *   POST  /api/v1/request/create/{rentalId}          a renter asks to rent a listing
 *   GET   /api/v1/request/requestorRequests          requests I made (paged, optional status)
 *   GET   /api/v1/request/requestorRequest/{id}      one request I made
 *   GET   /api/v1/request/requests                   requests on MY listings (paged, optional status)
 *   GET   /api/v1/request/request/{id}               one request on my listing
 *   PATCH /api/v1/request/status/{id}                the owner accepts / declines / completes / cancels
 */
import { api } from "./http";
import { isApiError } from "./client";

export type RentalRequestStatus =
  | "pending"
  | "accepted"
  | "rejected"
  | "completed"
  | "cancelled";

export const REQUEST_STATUSES: RentalRequestStatus[] = [
  "pending",
  "accepted",
  "rejected",
  "completed",
  "cancelled",
];

/** The short preview of a rental that comes with every request */
export interface RequestRentalPreview {
  _id: string;
  itemName: string;
  description?: string;
  category?: string;
  location?: string;
  rentalPrice: number;
  pricingDuration: string;
  itemCondition?: string;
  availableFor?: string;
}

/** The short profile of the other person */
export interface RequestPerson {
  _id: string;
  fullName?: string;
  email?: string;
  phoneNumber?: string;
}

/**
 * rentalId / rentalOwnerId / requestorId come back as a plain id in some
 * responses and as a filled-in object in others, so each is "id or object".
 */
export interface RentalRequest {
  _id: string;
  rentalId: string | RequestRentalPreview;
  rentalOwnerId: string | RequestPerson;
  requestorId: string | RequestPerson;
  preferredDate: string;
  preferredTime: string;
  message?: string;
  status: string;
  declineReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const asRentalPreview = (v: RentalRequest["rentalId"]) =>
  v && typeof v === "object" ? v : null;
export const asRequestPerson = (v: RentalRequest["rentalOwnerId"]) =>
  v && typeof v === "object" ? v : null;
/** The id, whichever shape the server sent */
export const idOf = (v: string | { _id: string } | undefined | null) =>
  !v ? "" : typeof v === "string" ? v : v._id;

interface RequestResponse {
  message: string;
  data: RentalRequest;
}

export interface RentalRequestPage {
  message: string;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: RentalRequest[];
}

export interface CreateRentalRequestInput {
  /** "2027-01-15T10:00:00.000Z" */
  preferredDate: string;
  /** "10:00 AM" */
  preferredTime: string;
  message?: string;
}

export interface UpdateRequestStatusInput {
  status: Exclude<RentalRequestStatus, "pending">;
  /** required when declining */
  declineReason?: string;
}

const EMPTY_PAGE: RentalRequestPage = {
  message: "",
  count: 0,
  total: 0,
  page: 1,
  totalPages: 0,
  data: [],
};

const pageOrEmpty = async (load: () => Promise<RentalRequestPage>) => {
  try {
    return await load();
  } catch (e) {
    if (isApiError(e) && e.status === 404) return EMPTY_PAGE;
    throw e;
  }
};

interface ListParams {
  status?: RentalRequestStatus;
  page?: number;
  limit?: number;
}

export const rentalRequestApi = {
  /** POST /api/v1/request/create/{rentalId} */
  create: (rentalId: string, input: CreateRentalRequestInput) =>
    api.post<RequestResponse>(
      `/api/v1/request/create/${encodeURIComponent(rentalId)}`,
      {
        preferredDate: input.preferredDate,
        preferredTime: input.preferredTime,
        ...(input.message?.trim() ? { message: input.message.trim() } : {}),
      },
    ),

  /** GET /api/v1/request/requestorRequests: requests I made */
  mine: ({ status, page = 1, limit = 20 }: ListParams = {}) =>
    pageOrEmpty(() =>
      api.get<RentalRequestPage>("/api/v1/request/requestorRequests", {
        params: { status, page, limit: Math.min(limit, 50) },
      }),
    ),

  /** GET /api/v1/request/requestorRequest/{requestId} */
  mineOne: async (id: string) =>
    (
      await api.get<RequestResponse>(
        `/api/v1/request/requestorRequest/${encodeURIComponent(id)}`,
      )
    ).data,

  /** GET /api/v1/request/requests: requests on my listings */
  received: ({ status, page = 1, limit = 20 }: ListParams = {}) =>
    pageOrEmpty(() =>
      api.get<RentalRequestPage>("/api/v1/request/requests", {
        params: { status, page, limit: Math.min(limit, 50) },
      }),
    ),

  /** GET /api/v1/request/request/{requestId} */
  receivedOne: async (id: string) =>
    (
      await api.get<RequestResponse>(
        `/api/v1/request/request/${encodeURIComponent(id)}`,
      )
    ).data,

  /** PATCH /api/v1/request/status/{requestId} */
  updateStatus: (id: string, input: UpdateRequestStatusInput) =>
    api.patch<RequestResponse>(
      `/api/v1/request/status/${encodeURIComponent(id)}`,
      {
        status: input.status,
        ...(input.declineReason?.trim()
          ? { declineReason: input.declineReason.trim() }
          : {}),
      },
    ),
};
