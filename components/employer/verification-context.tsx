import {
  ReactNode,
  createContext,
  useContext,
  useMemo,
  useState,
} from "react";

/** A photo of a document the user picked */
export interface PickedDoc {
  uri: string;
  name: string;
}

export type AccountType = "employer" | "agency";

export const ACCOUNT_TYPES: {
  id: AccountType;
  title: string;
  description: string;
}[] = [
  {
    id: "employer",
    title: "Employer",
    description: "I hire for my own company",
  },
  {
    id: "agency",
    title: "Job agency",
    description: "I recruit on behalf of clients",
  },
];

export const ORG_SIZES = [
  "1–10 employees",
  "11–50 employees",
  "51–200 employees",
  "201–500 employees",
  "500+ employees",
];

/** One choice: `value` is what the backend gets, `label` is what the person sees */
export interface Option {
  value: string;
  label: string;
}

export const COMPANY_TYPES: Option[] = [
  { value: "limitedCompany", label: "Limited company (Ltd)" },
  { value: "publicLimitedCompany", label: "Public limited company (PLC)" },
  { value: "registeredBusinessName", label: "Registered business name" },
  { value: "soleProprietor", label: "Sole proprietor" },
  { value: "partnership", label: "Partnership" },
  { value: "ngoOrNonProfit", label: "NGO / non-profit" },
  { value: "governmentAgency", label: "Government agency" },
  { value: "recruitmentOrJobAgency", label: "Recruitment / job agency" },
];

export const INDUSTRIES: Option[] = [
  {
    value: "constructionAndCivilEngineering",
    label: "Construction and civil engineering",
  },
  {
    value: "realEstateAndPropertyManagement",
    label: "Real estate and property management",
  },
  { value: "homeAndRepairServices", label: "Home and repair services" },
  {
    value: "electricalPlumbingAndHvac",
    label: "Electrical, plumbing and HVAC",
  },
  { value: "manufacturing", label: "Manufacturing" },
  { value: "logisticsAndTransport", label: "Logistics and transport" },
  {
    value: "hospitalityHotelsAndRestaurants",
    label: "Hospitality, hotels and restaurants",
  },
  { value: "retailAndEcommerce", label: "Retail and e-commerce" },
  { value: "technologyAndSoftware", label: "Technology and software" },
  { value: "telecommunications", label: "Telecommunications" },
  {
    value: "bankingFinanceAndInsurance",
    label: "Banking, finance and insurance",
  },
  { value: "oilGasEnergy", label: "Oil, gas and energy" },
  {
    value: "agricultureAndFoodProcessing",
    label: "Agriculture and food processing",
  },
  {
    value: "healthcareAndPharmaceuticals",
    label: "Healthcare and pharmaceuticals",
  },
  { value: "educationAndTraining", label: "Education and training" },
  {
    value: "mediaAdvertisingAndEntertainment",
    label: "Media, advertising and entertainment",
  },
  { value: "securityServices", label: "Security services" },
  {
    value: "cleaningAndFacilitiesManagement",
    label: "Cleaning and facilities management",
  },
  {
    value: "legalAccountingAndConsulting",
    label: "Legal, accounting and consulting",
  },
  { value: "staffAndRecruitment", label: "Staffing and recruitment" },
  { value: "other", label: "Other" },
];

export const ROLES_IN_COMPANY: Option[] = [
  { value: "ownerFounder", label: "Owner / founder" },
  { value: "director", label: "Director" },
  { value: "hrmanager", label: "HR manager" },
  { value: "recruiter", label: "Recruiter" },
];

export const labelsOf = (options: Option[]) => options.map((o) => o.label);
export const valueOfLabel = (options: Option[], label: string) =>
  options.find((o) => o.label === label)?.value ?? "";

/** The extra company details (everything below is saved as the person types) */
export interface KycExtraFields {
  roleInCompany: string; // label
  companyType: string; // label
  companyTypeOther: string;
  industry: string; // label
  industryOther: string;
  yearFounded: string;
  about: string; // company description, max 300 characters
  country: string;
  stateName: string;
  city: string;
  officeAddress: string;
  companyPhone: string;
  companyEmail: string;
  linkedinUrl: string;
  instagramUrl: string;
  xUrl: string;
  taxId: string;
  hiringCategories: string[]; // artisan category ids
  companyLogo: PickedDoc | null;
  proofOfAddress: PickedDoc | null;
}

export const INITIAL_EXTRA: KycExtraFields = {
  roleInCompany: "",
  companyType: "",
  companyTypeOther: "",
  industry: "",
  industryOther: "",
  yearFounded: "",
  about: "",
  country: "Nigeria",
  stateName: "",
  city: "",
  officeAddress: "",
  companyPhone: "",
  companyEmail: "",
  linkedinUrl: "",
  instagramUrl: "",
  xUrl: "",
  taxId: "",
  hiringCategories: [],
  companyLogo: null,
  proofOfAddress: null,
};

interface VerificationState {
  // Step 1
  accountType: AccountType;
  setAccountType: (v: AccountType) => void;
  fullName: string;
  setFullName: (v: string) => void;
  jobTitle: string;
  setJobTitle: (v: string) => void;
  workEmail: string;
  setWorkEmail: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;

  // Step 2
  companyName: string;
  setCompanyName: (v: string) => void;
  registrationNumber: string;
  setRegistrationNumber: (v: string) => void;
  registeredAddress: string;
  setRegisteredAddress: (v: string) => void;
  website: string;
  setWebsite: (v: string) => void;
  orgSize: string;
  setOrgSize: (v: string) => void;

  // Step 3
  idImage: PickedDoc | null;
  setIdImage: (v: PickedDoc | null) => void;
  businessDoc: PickedDoc | null;
  setBusinessDoc: (v: PickedDoc | null) => void;
  selfieUri: string | null;
  setSelfieUri: (v: string | null) => void;

  // Step 4
  confirmed: boolean;
  setConfirmed: (v: boolean) => void;

  // Extra company details (company profile, location, contact, logo...)
  extra: KycExtraFields;
  setExtra: (patch: Partial<KycExtraFields>) => void;

  /** Clears everything (for "Submit another verification") */
  reset: () => void;
}

const VerificationContext = createContext<VerificationState | undefined>(
  undefined,
);

export const VerificationProvider = ({ children }: { children: ReactNode }) => {
  const [accountType, setAccountType] = useState<AccountType>("employer");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registeredAddress, setRegisteredAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [orgSize, setOrgSize] = useState("");

  const [idImage, setIdImage] = useState<PickedDoc | null>(null);
  const [businessDoc, setBusinessDoc] = useState<PickedDoc | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [extra, setExtraState] = useState<KycExtraFields>(INITIAL_EXTRA);
  const setExtra = (patch: Partial<KycExtraFields>) =>
    setExtraState((prev) => ({ ...prev, ...patch }));

  const reset = () => {
    setAccountType("employer");
    setFullName("");
    setJobTitle("");
    setWorkEmail("");
    setPhone("");
    setCompanyName("");
    setRegistrationNumber("");
    setRegisteredAddress("");
    setWebsite("");
    setOrgSize("");
    setIdImage(null);
    setBusinessDoc(null);
    setSelfieUri(null);
    setConfirmed(false);
    setExtraState(INITIAL_EXTRA);
  };

  const value = useMemo<VerificationState>(
    () => ({
      accountType,
      setAccountType,
      fullName,
      setFullName,
      jobTitle,
      setJobTitle,
      workEmail,
      setWorkEmail,
      phone,
      setPhone,
      companyName,
      setCompanyName,
      registrationNumber,
      setRegistrationNumber,
      registeredAddress,
      setRegisteredAddress,
      website,
      setWebsite,
      orgSize,
      setOrgSize,
      idImage,
      setIdImage,
      businessDoc,
      setBusinessDoc,
      selfieUri,
      setSelfieUri,
      confirmed,
      setConfirmed,
      extra,
      setExtra,
      reset,
    }),

    [
      accountType,
      fullName,
      jobTitle,
      workEmail,
      phone,
      companyName,
      registrationNumber,
      registeredAddress,
      website,
      orgSize,
      idImage,
      businessDoc,
      selfieUri,
      confirmed,
      extra,
    ],
  );

  return (
    <VerificationContext.Provider value={value}>
      {children}
    </VerificationContext.Provider>
  );
};

export const useVerification = () => {
  const ctx = useContext(VerificationContext);
  if (!ctx)
    throw new Error(
      "useVerification must be used inside <VerificationProvider>",
    );
  return ctx;
};
