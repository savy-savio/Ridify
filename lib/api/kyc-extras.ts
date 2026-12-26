/**
 * The extra company details collected during employer / agency verification.
 *
 * The app already collects and shows these. They are only SENT to the server
 * when SEND_NEW_KYC_FIELDS is true, so verification keeps working until the
 * backend accepts the new fields. Switch it on once the backend is ready.
 */
export const SEND_NEW_KYC_FIELDS = false;

type PickedFile = { uri: string; name?: string };
type MakeFile = (file: PickedFile, fallbackName: string) => unknown;

export interface KycExtras {
  roleInCompany: string; // owner | director | hr_manager | recruiter
  companyType: string; // limited_company | ... | other
  companyTypeOther?: string; // only when companyType is "other"
  industry: string; // construction | ... | other
  industryOther?: string; // only when industry is "other"
  yearFounded?: string;
  companyDescription: string; // max 300 characters
  country: string;
  state: string;
  city: string;
  officeAddress?: string;
  companyPhone: string;
  companyEmail: string;
  linkedinUrl?: string;
  instagramUrl?: string;
  xUrl?: string;
  taxId?: string;
  hiringCategories: string[]; // same values as the artisan categories
  acceptedTerms: boolean;
  companyLogo: PickedFile; // required image
  proofOfAddress?: PickedFile; // optional image
}

/** Adds the new fields to the multipart form (does nothing while SEND_NEW_KYC_FIELDS is false) */
export const appendKycExtras = (
  form: FormData,
  extras: KycExtras | undefined,
  toFile: MakeFile,
) => {
  if (!SEND_NEW_KYC_FIELDS || !extras) return;

  const text = (key: string, value?: string) => {
    const v = value?.trim();
    if (v) form.append(key, v);
  };

  text("roleInCompany", extras.roleInCompany);
  text("companyType", extras.companyType);
  text("companyTypeOther", extras.companyTypeOther);
  text("industry", extras.industry);
  text("industryOther", extras.industryOther);
  text("yearFounded", extras.yearFounded);
  text("companyDescription", extras.companyDescription);
  text("country", extras.country);
  text("state", extras.state);
  text("city", extras.city);
  text("officeAddress", extras.officeAddress);
  text("companyPhone", extras.companyPhone);
  text("companyEmail", extras.companyEmail);
  text("linkedinUrl", extras.linkedinUrl);
  text("instagramUrl", extras.instagramUrl);
  text("xUrl", extras.xUrl);
  text("taxId", extras.taxId);
  extras.hiringCategories.forEach((c) => form.append("hiringCategories", c));
  form.append("acceptedTerms", extras.acceptedTerms ? "true" : "false");
  form.append("companyLogo", toFile(extras.companyLogo, "company-logo.jpg") as never);
  if (extras.proofOfAddress) {
    form.append("proofOfAddress", toFile(extras.proofOfAddress, "proof-of-address.jpg") as never);
  }
};
