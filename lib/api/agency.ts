import { isApiError } from "./client";
import { toFile, toOrgSize } from "./employer";
import { api } from "./http";
import { appendKycExtras, type KycExtras } from "./kyc-extras";
import type {
  AgencyKyc,
  AgencyKycResponse,
  SubmitAgencyKycInput,
} from "./types";

export const agencyApi = {
  /** POST /api/v1/agency/jobAgencyKyc (multipart) */
  submitKyc: (input: SubmitAgencyKycInput & { extras?: KycExtras }) => {
    const form = new FormData();
    form.append("fullLegalName", input.fullLegalName.trim());
    form.append("jobTitle", input.jobTitle.trim());
    form.append("workEmail", input.workEmail.trim());
    form.append("phoneNumber", input.phoneNumber.trim());
    form.append("companyName", input.companyName.trim());
    form.append("registrationNumber", input.registrationNumber.trim());
    form.append("registrationAddress", input.registrationAddress.trim());
    // companyWebsite is optional: only sent when filled in
    if (input.companyWebsite?.trim()) {
      form.append("companyWebsite", input.companyWebsite.trim());
    }
    form.append("organizationSize", toOrgSize(input.organizationSizeLabel));
    form.append("identification", toFile(input.identification, "identification.jpg"));
    form.append("selfie", toFile(input.selfie, "selfie.jpg"));
    form.append("businessDocument", toFile(input.businessDocument, "business-document.jpg"));
    appendKycExtras(form, input.extras, toFile); // the new company details
    return api.post<AgencyKycResponse>("/api/v1/agency/jobAgencyKyc", form);
  },

  /** GET /api/v1/agency/getJobAgencyKyc. Returns null if the user has no KYC yet. */
  getKyc: async (): Promise<AgencyKyc | null> => {
    try {
      const res = await api.get<AgencyKycResponse>(
        "/api/v1/agency/getJobAgencyKyc",
      );
      return res.data ?? null;
    } catch (e) {
      if (isApiError(e) && e.status === 404) return null; // nothing submitted yet
      throw e;
    }
  },
};