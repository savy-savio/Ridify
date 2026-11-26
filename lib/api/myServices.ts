import { useMutation } from "@tanstack/react-query";
import { api } from "./http";

/** A picture or video picked from the phone */
export interface PickedFile {
  uri: string;
  name?: string;
  mimeType?: string;
}

export const MAX_SERVICE_PHOTOS = 5;

/**
 * The server only accepts these exact values (case and spelling matter).
 * `label` is what the artisan sees, `value` is what is sent.
 */
export interface ServiceOption {
  label: string;
  value: string;
}

/** How the artisan prefers to be engaged */
export const ENGAGEMENT_OPTIONS: ServiceOption[] = [
  { label: "Gig", value: "gig" },
  { label: "Contract", value: "contract" },
  { label: "Full time", value: "full-time" },
  { label: "Part time", value: "part/time" },
];

/** How the rate is charged */
export const RATE_TYPE_OPTIONS: ServiceOption[] = [
  { label: "Hourly", value: "hourly" },
  { label: "Daily", value: "daily" },
  { label: "Monthly", value: "monthly" },
  { label: "Per job", value: "perJob" },
  { label: "Fixed", value: "fixed" },
];

/** Whether the artisan is taking work right now */
export const AVAILABILITY_OPTIONS: ServiceOption[] = [
  { label: "Available", value: "available" },
  { label: "Not available", value: "notAvailable" },
];

/** Value from the server -> text to show (e.g. "perJob" -> "Per job") */
export const rateTypeLabel = (value?: string | null) => {
  const raw = (value ?? "").trim();
  return RATE_TYPE_OPTIONS.find((o) => o.value.toLowerCase() === raw.toLowerCase())?.label ?? raw;
};

export interface UploadMyServiceInput {
  service: string;
  engagement: string; // a value from ENGAGEMENT_OPTIONS, e.g. "full-time"
  availability: string; // a value from AVAILABILITY_OPTIONS, e.g. "available"
  description: string;
  area: string;
  cityState: string;
  rate: string; // digits only, e.g. "15000"
  rateType: string; // a value from RATE_TYPE_OPTIONS, e.g. "perJob"
  whatsIncluded: string[]; // one item per entry
  photos: PickedFile[]; // 1 to 5
  video?: PickedFile | null; // optional, one
}

/** POST /api/v1/artisan/myservices -> data */
export interface UploadedService {
  _id: string;
  artisanId: string;
  category: string;
  service: string;
  engagement: string;
  description: string;
  area: string;
  cityState: string;
  rate: number;
  rateType: string;
  whatsIncluded: string[];
  photos: string[];
  video?: string;
  createdAt: string;
}

export interface UploadMyServiceResponse {
  message: string;
  data: UploadedService;
}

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

/** Turns a picked file into the object FormData needs on a phone */
const toFile = (file: PickedFile, fallbackName: string, fallbackType: string) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  // the phone's own type wins, then the file ending, then the fallback
  return { uri: file.uri, name, type: file.mimeType || MIME[ext] || fallbackType } as any;
};

/**
 * Creates a service for the signed-in artisan.
 * The artisan comes from the access token and the category from their KYC, so neither is sent.
 */
export const uploadMyService = (input: UploadMyServiceInput) => {
  const form = new FormData();
  form.append("service", input.service.trim());
  form.append("engagement", input.engagement.trim());
  form.append("availability", input.availability.trim());
  form.append("description", input.description.trim());
  form.append("area", input.area.trim());
  form.append("cityState", input.cityState.trim());
  form.append("rate", String(Number(input.rate.replace(/,/g, ""))));
  form.append("rateType", input.rateType.trim()); // sent exactly: "perJob" is case-sensitive
  // one comma-separated string, so commas inside an item are removed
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
    .forEach((p, i) =>
      form.append("photos", toFile(p, `service-${i + 1}.jpg`, "image/jpeg")),
    );
  if (input.video) {
    form.append("video", toFile(input.video, "service-video.mp4", "video/mp4"));
  }
  return api.post<UploadMyServiceResponse>("/api/v1/artisan/myservices", form);
};

/** Use it like: await upload.mutateAsync(input) */
export const useUploadMyService = () =>
  useMutation({ mutationFn: (input: UploadMyServiceInput) => uploadMyService(input) });