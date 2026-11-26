import { isApiError } from "./client";
import { api } from "./http";
import type {
  EmployerKyc,
  EmployerKycResponse,
  SubmitEmployerKycInput,
} from "./types";

/* ------------------------------------------------------------------ */
/* App label -> value the server stores.                               */
/* The docs only say "use a value your schema accepts". Only "11-50"   */
/* is confirmed by the sample response; the rest follow the same       */
/* pattern. CHECK THESE AGAINST YOUR BACKEND ENUM.                     */
/* ------------------------------------------------------------------ */

// The server now stores organizationSize as a NUMBER, so a range can't be sent.
// Each choice sends the smallest headcount in its range.
const ORG_SIZE_API: Record<string, string> = {
  "1–10 employees": "1",
  "11–50 employees": "11",
  "51–200 employees": "51",
  "201–500 employees": "201",
  "500+ employees": "500",
};

export const toOrgSize = (label: string) => ORG_SIZE_API[label] ?? label.trim();

const MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
};

export const toFile = (file: { uri: string; name?: string }, fallbackName: string) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "jpg";
  return { uri: file.uri, name, type: MIME[ext] ?? "image/jpeg" } as any;
};

export const employerApi = {
  /** POST /api/v1/hr/employerKyc (multipart) */
  submitKyc: (input: SubmitEmployerKycInput) => {
    const form = new FormData();
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("jobTitle", input.jobTitle.trim());
    form.append("workEmail", input.workEmail.trim());
    form.append("companyName", input.companyName.trim());
    form.append("registrationNumber", input.registrationNumber.trim());
    form.append("registeredAddress", input.registeredAddress.trim());
    // companyWebsite is optional: only sent when filled in
    if (input.companyWebsite?.trim()) {
      form.append("companyWebsite", input.companyWebsite.trim());
    }
    form.append("organizationSize", toOrgSize(input.organizationSizeLabel));
    form.append("identification", toFile(input.identification, "identification.jpg"));
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    form.append("businessDocument", toFile(input.businessDocument, "business-document.jpg"));
    return api.post<EmployerKycResponse>("/api/v1/hr/employerKyc", form);
  },

  /** GET /api/v1/hr/getEmployerKyc. Returns null if the user has no KYC yet. */
  getKyc: async (): Promise<EmployerKyc | null> => {
    try {
      const res = await api.get<EmployerKycResponse>(
        "/api/v1/hr/getEmployerKyc",
      );
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // nothing submitted yet
      throw e;
    }
  },
};