import type { RoleSelectRequest } from "./types";

/**
 * Values saved on the device for the "what are you looking for" and "role"
 * choices. This is the only place that needs to change.
 */

export type SearchingFor = "home" | "work" | "rental";

// saved as searchingFor
export const SEARCHING_FOR_API: Record<SearchingFor, string> = {
  home: "findAHome",
  work: "findWork",
  // the backend accepts exactly: findAHome, findWork, rental
  rental: "rental",
};

// saved role fields for each role the user can pick in the app.
// The server only accepts these values:
//   roleForHome: user, admin, landlord, agent, realtor
//   roleForJob:  jobSeeker, hr, artisan, artisanEmployer
export const ROLE_BODY: Record<string, RoleSelectRequest> = {
  home: { roleForHome: "user" },
  landlord: { roleForHome: "landlord" },
  work: { roleForJob: "jobSeeker" },
  employer: { roleForJob: "hr" }, // the server has no plain "employer"; "hr" is the hiring role
  artisan: { roleForJob: "artisan" },
  // the other values the server accepts
  agent: { roleForHome: "agent" },
  realtor: { roleForHome: "realtor" },
  hr: { roleForJob: "hr" },
  jobAgent: { roleForJob: "hr" }, // "jobAgent" is no longer accepted
  artisanEmployer: { roleForJob: "artisanEmployer" },
  jobSeeker: { roleForJob: "jobSeeker" },
  // Rentals: "rentalUser" rents things, "owner" lists things for rent (needs KYC).
  // CHECK AGAINST YOUR BACKEND: the field name roleSelect expects for these.
  rentalUser: { roleForRental: "rentalUser" },
  owner: { roleForRental: "owner" },
};

/**
 * Every value the server accepts, and the part of the app it belongs to.
 *   roleForHome: user, admin, landlord, agent, realtor
 *   roleForJob:  jobSeeker, hr, artisan, artisanEmployer, employer, jobAgent
 * (artisanEmployer is an artisan who also hires, so it gets the employer
 * dashboard, which can post both a service and a job.)
 */
export type AppRole =
  | "home"
  | "admin"
  | "landlord"
  | "work"
  | "artisan"
  | "employer"
  | "rentalUser"
  | "owner";

const squash = (v?: string | null) =>
  (v ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]/g, "");

const ROLE_FOR_HOME_TO_APP: Record<string, AppRole> = {
  user: "home",
  admin: "admin",
  landlord: "landlord",
  agent: "landlord",
  realtor: "landlord",
};

const ROLE_FOR_JOB_TO_APP: Record<string, AppRole> = {
  jobseeker: "work",
  artisan: "artisan",
  hr: "employer",
  employer: "employer",
  jobagent: "employer",
  artisanemployer: "employer",
};

const ROLE_FOR_RENTAL_TO_APP: Record<string, AppRole> = {
  rentaluser: "rentalUser",
  owner: "owner",
};

/** An exact roleForRental value -> app role, or null if it is not one of the server values */
export const appRoleFromRentalValue = (v?: string | null): AppRole | null =>
  ROLE_FOR_RENTAL_TO_APP[squash(v)] ?? null;

/** An exact roleForHome value -> app role, or null if it is not one of the server values */
export const appRoleFromHomeValue = (v?: string | null): AppRole | null =>
  ROLE_FOR_HOME_TO_APP[squash(v)] ?? null;

/** An exact roleForJob value -> app role, or null if it is not one of the server values */
export const appRoleFromJobValue = (v?: string | null): AppRole | null =>
  ROLE_FOR_JOB_TO_APP[squash(v)] ?? null;

/** A role id saved on the phone (any server value) -> app role id */
export const normalizeAppRole = (id?: string | null): string | null => {
  if (!id) return null;
  const squashed = squash(id);
  // "owner" is also a landlord word, so only the rental ids are matched here
  if (squashed === "rentaluser" || id === "owner")
    return appRoleFromRentalValue(id);
  return appRoleFromJobValue(id) ?? appRoleFromHomeValue(id) ?? id;
};

/**
 * Body for POST /roleSelect. `categoryForArtisan` (e.g. "plumber") is only
 * added for artisans, and only when you know it.
 */
export const toRoleBody = (
  roleId: string,
  categoryForArtisan?: string,
): RoleSelectRequest => {
  const body = ROLE_BODY[roleId] ?? {};
  return roleId === "artisan" && categoryForArtisan?.trim()
    ? { ...body, categoryForArtisan: categoryForArtisan.trim() }
    : { ...body };
};

const clean = (v?: string | null) => (v ?? "").trim().toLowerCase();

/**
 * The server gives every new account roleForHome: "user". That is a default,
 * not something the person picked, so it must not count as a role.
 */
const DEFAULT_ROLE_VALUES = ["user", "customer"];
const chosen = (v?: string | null) => {
  const c = clean(v);
  return c && !DEFAULT_ROLE_VALUES.includes(c) ? c : "";
};

/** server "searchingFor" (e.g. "apartment" or "findAHome") -> 'home' | 'work' */
export const fromApiSearchingFor = (
  value?: string | null,
): SearchingFor | null => {
  const v = clean(value);
  if (!v) return null;
  if (
    ["home", "apartment", "findahome", clean(SEARCHING_FOR_API.home)].includes(
      v,
    )
  )
    return "home";
  if (["rental", "rentals", "findrental", "findrentals"].includes(v))
    return "rental";
  if (
    [
      "work",
      "job",
      "findajob",
      "findwork",
      clean(SEARCHING_FOR_API.work),
    ].includes(v)
  )
    return "work";
  return null;
};

const LANDLORD_WORDS = [
  "landlord",
  "agent",
  "propertyagent",
  "realtor",
  "owner",
];
const EMPLOYER_WORDS = [
  "employer",
  "agent",
  "jobagent",
  "hr",
  "artisanemployer",
  "poster",
  "recruiter",
];
const ARTISAN_WORDS = ["artisan", "skilledworker", "skilled"];

/**
 * What the server saved (roleForHome / roleForJob) -> app role id
 * ('home' | 'landlord' | 'admin' | 'work' | 'artisan' | 'employer'), or null if nothing saved.
 */
export const roleFromServer = (
  fields: {
    roleForHome?: string | null;
    roleForJob?: string | null;
    roleForRental?: string | null;
  },
  prefer?: SearchingFor | null,
): string | null => {
  const fromRental = () => {
    const rental = chosen(fields.roleForRental);
    const role = rental ? (appRoleFromRentalValue(rental) ?? null) : null;
    // The server gives EVERY new account roleForRental: "rentalUser" as a default.
    // That is not a choice: it only counts once they said they want rentals.
    // ("owner" is never a default, so it always counts.)
    if (role === "rentalUser" && prefer !== "rental") return null;
    return role;
  };
  const fromHome = () => {
    // "user" is both the account default and what "Looking for a Home" saves.
    // It only counts as a choice once they said they are looking for a home.
    if (clean(fields.roleForHome) === "user") {
      return prefer === "home" ? "home" : null;
    }
    const home = chosen(fields.roleForHome);
    if (!home) return null;
    return appRoleFromHomeValue(home) ?? "home";
  };
  const fromJob = () => {
    const job = chosen(fields.roleForJob);
    if (!job) return null;
    return appRoleFromJobValue(job) ?? "work";
  };
  // look at the side they are searching for first
  if (prefer === "rental") return fromRental();
  return prefer === "work"
    ? (fromJob() ?? fromHome() ?? fromRental())
    : (fromHome() ?? fromJob() ?? fromRental());
};

// ---------- the account role the server sends at login ----------

export type AccountRole =
  | "rentalUser"
  | "admin"
  | "landlord"
  | "home"
  | "artisan"
  | "employer"
  | "work";

const ADMIN_WORDS = ["admin", "administrator", "superadmin"];
const HOME_WORDS = [
  "tenant",
  "user",
  "homeseeker",
  "renter",
  "customer",
  "seeker",
  "buyer",
];
const WORK_WORDS = ["jobseeker", "jobseekers", "worker"];

/**
 * The `role` from the login response -> which part of the app the user belongs
 * to. Returns null when the role is missing or not one we know, so the app can
 * fall back to the choices the user made in onboarding.
 */
export const roleFromAccountRole = (
  role?: string | null,
): AccountRole | null => {
  const r = clean(role).replace(/[\s_-]/g, "");
  if (!r) return null;
  if (r === "rentaluser") return "rentalUser";
  const exact = appRoleFromJobValue(r) ?? appRoleFromHomeValue(r);
  if (exact && exact !== "owner") return exact;
  if (ADMIN_WORDS.includes(r)) return "admin";
  if (LANDLORD_WORDS.includes(r)) return "landlord";
  if (ARTISAN_WORDS.includes(r)) return "artisan";
  if (EMPLOYER_WORDS.includes(r)) return "employer";
  if (WORK_WORDS.includes(r)) return "work";
  if (HOME_WORDS.includes(r)) return "home";
  return null;
};

export const isAdminRole = (role?: string | null) =>
  roleFromAccountRole(role) === "admin";

// ---------- artisan KYC: primary trade and availability ----------

/** The label the user sees, and the value the server stores */
export interface ChoiceOption {
  label: string;
  api: string;
}

// The server only accepts these primaryTrade values (spelled exactly like this)
export const TRADE_OPTIONS: ChoiceOption[] = [
  { label: "Electrician", api: "electrician" },
  { label: "Plumber", api: "plumber" },
  { label: "Painter", api: "painter" },
  { label: "HVAC", api: "HVAC" },
  { label: "Carpenter", api: "carpenter" },
  { label: "Culinary", api: "curlinary" }, // the server spells it "curlinary"
  { label: "Security", api: "security" },
  { label: "Welder", api: "welder" },
  { label: "Mechanic", api: "mechanic" },
  { label: "Cleaner", api: "cleaner" },
  { label: "Tailor / Fashion designer", api: "tailor/fashionDesigner" },
  { label: "Other skilled work", api: "otherSkilledWork" },
];

// The server only accepts these availability values
export const AVAILABILITY_OPTIONS: ChoiceOption[] = [
  { label: "Available immediately", api: "availableImmediately" },
  { label: "Available within 1 week", api: "availableWithinAWeek" },
  { label: "Available within 1 month", api: "availableWithinAMonth" },
  { label: "Open to offers", api: "openToOffer" },
];

const sameValue = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** label -> value for the server (unknown text is sent as typed) */
const toApi = (options: ChoiceOption[], label: string) =>
  options.find((o) => sameValue(o.label, label))?.api ?? label.trim();

/** value from the server -> label to show (unknown values are shown as they are) */
const fromApi = (options: ChoiceOption[], value?: string | null) => {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  return options.find((o) => sameValue(o.api, raw))?.label ?? raw;
};

export const toTradeApi = (label: string) => toApi(TRADE_OPTIONS, label);
export const tradeFromApi = (value?: string | null) =>
  fromApi(TRADE_OPTIONS, value);

export const toAvailabilityApi = (label: string) =>
  toApi(AVAILABILITY_OPTIONS, label);
export const availabilityFromApi = (value?: string | null) =>
  fromApi(AVAILABILITY_OPTIONS, value);
