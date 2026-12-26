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
  pdf: "application/pdf", // the business document may be a PDF
};

export const toFile = (
  file: { uri: string; name?: string },
  fallbackName: string,
) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "jpg";
  return { uri: file.uri, name, type: MIME[ext] ?? "image/jpeg" } as any;
};

export const employerApi = {
  /** POST /api/v1/hr/employerKyc (multipart) */
  submitKyc: (input: SubmitEmployerKycInput) => {
    const form = new FormData();

    // required text fields
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("jobTitle", input.jobTitle.trim());
    form.append("roleInCompany", input.roleInCompany.trim());
    form.append("companyEmail", input.companyEmail.trim());
    form.append("phoneNumber", input.phoneNumber.trim());
    form.append("companyName", input.companyName.trim());
    form.append("companyType", input.companyType.trim());
    form.append("industry", input.industry.trim());
    form.append("aboutTheCompany", input.aboutTheCompany.trim());
    form.append("registrationNumber", input.registrationNumber.trim());
    form.append("officeAddress", input.officeAddress.trim());
    form.append("city", input.city.trim());
    form.append("state", input.state.trim());
    form.append("country", input.country.trim());
    form.append("organizationSize", toOrgSize(input.organizationSizeLabel));

    // optional text fields: only sent when filled in
    const optional = (key: string, value?: string) => {
      const v = value?.trim();
      if (v) form.append(key, v);
    };
    optional("yearFounded", input.yearFounded);
    optional("taxId", input.taxId);
    optional("companyWebsite", input.companyWebsite);
    optional("linkedIn", input.linkedIn);
    optional("instagram", input.instagram);
    optional("xTwitter", input.xTwitter);
    optional("whatDoYouHireFor", input.whatDoYouHireFor);

    // required files (one each)
    form.append(
      "identification",
      toFile(input.identification, "identification.jpg"),
    );
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    form.append(
      "businessDocument",
      toFile(input.businessDocument, "business-document.jpg"),
    );

    // optional files
    if (input.companyLogo) {
      form.append("companyLogo", toFile(input.companyLogo, "company-logo.jpg"));
    }
    if (input.proofOfAddress) {
      form.append(
        "proofOfAddress",
        toFile(input.proofOfAddress, "proof-of-address.jpg"),
      );
    }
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
