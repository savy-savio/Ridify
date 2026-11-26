import { isApiError } from "./client";
import { api } from "./http";
import type {
  CreateInspectionInput,
  Inspection,
  InspectionPerson,
  InspectionProperty,
  InspectionResponse,
  InspectionsResponse,
  UpdateInspectionStatusInput,
} from "./types";

/**
 * Inspection endpoints
 *
 * Someone who wants to see a property (the "inspector"):
 *   POST   /api/v1/inspection/createInspection
 *   GET    /api/v1/inspection/inspectorsRequests
 *   GET    /api/v1/inspection/singleInspectorRequest/{inspectionId}
 *
 * The landlord who owns the property:
 *   GET    /api/v1/inspection/getAgentsInspections
 *   GET    /api/v1/inspection/getSingleInspection/{inspectionId}
 *   PATCH  /api/v1/inspection/updateInspections/{inspectionId}
 */

/**
 * The status text the server expects when the landlord answers a request.
 * The server accepts exactly: accepted, declined, completed, cancelled.
 */
export const INSPECTION_ACTION = {
  approve: "accepted",
  decline: "declined",
} as const;

const emptyList: InspectionsResponse = { message: "", count: 0, data: [] };

const base = "/api/v1/inspection";

export const inspectionApi = {
    /**
   * POST createInspection/{propertyId}: ask to inspect a property.
   * The property id is in the address, the body only has the date, time and message.
   */
  create: (input: CreateInspectionInput) =>
    api.post<InspectionResponse>(
      `${base}/createInspection/${encodeURIComponent(input.propertyId)}`,
      {
        preferredDate: input.preferredDate,
        preferredTime: input.preferredTime,
        ...(input.message?.trim() ? { message: input.message.trim() } : {}),
      },
    ),

  /** GET inspectorsRequests: the requests the signed-in user made */
  myRequests: async (): Promise<InspectionsResponse> => {
    try {
      return await api.get<InspectionsResponse>(`${base}/inspectorsRequests`);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyList; // none yet
      throw e;
    }
  },

  /** GET singleInspectorRequest/{id}: one request the signed-in user made */
  myRequest: (id: string) =>
    api.get<InspectionResponse>(
      `${base}/singleInspectorRequest/${encodeURIComponent(id)}`,
    ),

  /** GET getAgentsInspections: requests sent to the signed-in landlord */
  landlordRequests: async (): Promise<InspectionsResponse> => {
    try {
      return await api.get<InspectionsResponse>(`${base}/getAgentsInspections`);
    } catch (e) {
      if (isApiError(e) && e.status === 404) return emptyList; // none yet
      throw e;
    }
  },

  /** GET getSingleInspection/{id}: one request sent to the signed-in landlord */
  landlordRequest: (id: string) =>
    api.get<InspectionResponse>(
      `${base}/getSingleInspection/${encodeURIComponent(id)}`,
    ),

  /** PATCH updateInspections/{id}: approve or decline a request */
  updateStatus: (id: string, input: UpdateInspectionStatusInput) =>
    api.patch<InspectionResponse>(
      `${base}/updateInspections/${encodeURIComponent(id)}`,
      {
        status: input.status,
        ...(input.declineReason?.trim()
          ? { declineReason: input.declineReason.trim() }
          : {}),
      },
    ),
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** The property object, or null when the server only sent its id */
export const asProperty = (v: Inspection["propertyId"]): InspectionProperty | null =>
  v && typeof v === "object" ? v : null;

/** The person object, or null when the server only sent their id */
export const asPerson = (
  v: Inspection["landLordId"] | Inspection["inspectorId"],
): InspectionPerson | null => (v && typeof v === "object" ? v : null);

/** The property's id, whether the server sent the object or just the id */
export const propertyIdOf = (i: Inspection) =>
  typeof i.propertyId === "object" && i.propertyId
    ? i.propertyId._id
    : String(i.propertyId ?? "");

/** Newest request first */
export const sortNewest = (list: Inspection[]) =>
  [...list].sort(
    (a, b) =>
      new Date(b.createdAt ?? b.preferredDate).getTime() -
      new Date(a.createdAt ?? a.preferredDate).getTime(),
  );

/* ---------------------------- dates & times ---------------------------- */

/** Times a person can pick for an inspection */
export const TIME_SLOTS = [
  "8:00 AM",
  "9:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "1:00 PM",
  "2:00 PM",
  "3:00 PM",
  "4:00 PM",
  "5:00 PM",
  "6:00 PM",
];

/** "10:00 AM" -> { hours: 10, minutes: 0 } (24-hour clock) */
export const parseTime = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time.trim());
  if (!m) return null;
  let hours = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") hours += 12;
  return { hours, minutes: Number(m[2]) };
};

/**
 * Calendar day ("2026-11-20") + time ("10:00 AM") -> "2026-11-20T10:00:00.000Z",
 * the same shape the server's example uses.
 */
export const buildPreferredDate = (dateKey: string, time: string) => {
  const t = parseTime(time);
  const [y, mo, d] = dateKey.split("-").map(Number);
  if (!t || !y || !mo || !d) return "";
  return new Date(Date.UTC(y, mo - 1, d, t.hours, t.minutes)).toISOString();
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** "2026-11-20T10:00:00.000Z" -> "Fri, 20 Nov 2026" (read the same way buildPreferredDate wrote it) */
export const formatInspectionDate = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** A readable "Sent 10 Nov 2026" style date for createdAt */
export const formatShortDate = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

/** "2026-11-20" for a local Date (what react-native-calendars uses) */
export const toDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const formatNaira = (v?: number | string) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return "";
  return `₦${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
};

export const placeLine = (p: InspectionProperty | null) =>
  p ? [p.streetAddress, p.city, p.state].filter(Boolean).join(", ") : "";