import { ApiError } from "./client";
import { api, request } from "./http";
import { firstImage, playableVideo } from "../image";
import { tradeFromApi } from "./values";

export interface Kyc {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  verified: boolean;
  submittedAt: string;
  docType: string;
  docUrl: string;
  selfie?: string;
  // extra details that agency and employer KYC records carry
  jobTitle?: string;
  workEmail?: string;
  companyName?: string;
  registrationNumber?: string;
  registrationAddress?: string;
  companyWebsite?: string;
  organizationSize?: string;
  businessDocument?: string;
  // extra details that artisan KYC records carry
  primaryTrade?: string;
  location?: string;
  yearsOfExperience?: number;
  availability?: string;
  about?: string;
  // extra details that landlord KYC records carry
  dateOfBirth?: string;
  homeAddress?: string;
  city?: string;
  propertyAddress?: string;
  numberOfProperties?: number;
  ownershipType?: string;
}
export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  joinedAt: string;
  role?: string;
  verified?: boolean;
  blocked?: boolean;
  image?: string;
}
export interface Property {
  id: string;
  title: string;
  address: string;
  price: number;
  available: boolean;
  image: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  about: string;
  amenities: string[];
  landlordId: string;
  landlordName: string;
  createdAt: string;
  images?: string[];
  videos?: string[];
  propertyType?: string;
}
export interface Inspection {
  id: string;
  landlordId: string;
  createdAt: string;
  property: {
    id: string;
    title: string;
    address: string;
    price: number;
    available: boolean;
    type?: string;
  } | null;
  inspector: {
    id: string;
    name: string;
    email: string;
    phone: string;
  } | null;
}

export interface AdminJob {
  id: string;
  posterId: string;
  title: string;
  about: string;
  description: string;
  qualification: string;
  experience: string;
  createdAt: string;
  status?: string;
  /** the job picture (undefined when the job has none) */
  image?: string;
}

/** One page of jobs, plus where it sits in the whole list */
export interface AdminJobsPage {
  jobs: AdminJob[];
  count: number; // jobs on this page
  total: number; // jobs in all pages
  page: number;
  totalPages: number;
}

// ---------- server shapes ----------

interface ServerOwner {
  _id?: string;
  fullName?: string;
  email?: string;
  workEmail?: string;
  phoneNumber?: string | number;
}

interface ServerKyc {
  _id: string;
  landLordId?: ServerOwner | string | null;
  kycVerified?: boolean;
  createdAt?: string;
  verifiedAt?: string;
  // landlord KYC fields
  DateOfBirth?: string;
  HomeAddress?: string;
  city?: string;
  propertyAddress?: string;
  NumberOfProperties?: number | string;
  ownershipType?: string;
  // agency KYC fields
  jobAgencyId?: ServerOwner | string | null;
  // employer (HR) KYC fields
  employerId?: ServerOwner | string | null;
  registeredAddress?: string;
  // artisan KYC fields
  artisanId?: ServerOwner | string | null;
  email?: string;
  cityOrLocation?: string;
  primaryTrade?: string;
  yearsOfExperience?: number | string;
  availability?: string;
  aboutYourWork?: string;
  // shared by landlords, agencies, employers and artisans
  fullLegalName?: string;
  jobTitle?: string;
  workEmail?: string;
  phoneNumber?: string | number;
  companyName?: string;
  registrationNumber?: string;
  registrationAddress?: string;
  companyWebsite?: string;
  organizationSize?: string;
  identification?: string;
  businessDocument?: string;
  selfie?: string;
}

/** The KYC list endpoints all return { data: [...] } (some add success / count) */
interface KycListResponse {
  message?: string;
  success?: boolean;
  count?: number;
  data: ServerKyc[];
}

interface KycOneResponse {
  message: string;
  data: ServerKyc;
}

interface ServerUser {
  _id: string;
  fullName?: string;
  email?: string;
  phoneNumber?: string | number;
  role?: string | null;
  roleForHome?: string | null;
  roleForJob?: string | null;
  isVerified?: boolean;
  isBlocked?: boolean;
  isDeleted?: boolean;
  image?: string | null;
  createdAt?: string;
}

interface UsersResponse {
  message?: string;
  count?: number;
  data: ServerUser[];
}

interface ServerProperty {
  _id: string;
  landLordId?: ServerOwner | string | null;
  title?: string;
  propertyType?: string;
  beds?: number;
  baths?: number;
  area?: number;
  description?: string;
  state?: string;
  city?: string;
  streetAddress?: string;
  rent?: string | number;
  availability?: string;
  status?: string;
  gallery?: unknown; // links: either a flat list or nested lists
  video?: unknown; 
  amenities?: string[];
  isDeleted?: boolean;
  createdAt?: string;
}

interface PropertiesResponse {
  message?: string;
  count?: number;
  data: ServerProperty[];
}

interface ServerJob {
  _id: string;
  posterId?: ServerOwner | string | null;
  jobTitle?: string;
  aboutJob?: string;
  description?: string;
  qualification?: string;
  experience?: string;
  createdAt?: string;
  status?: string;
  image?: unknown; // a link, e.g. a Cloudinary url
  imagePublicId?: string;
}

interface JobsResponse {
  message?: string;
  count?: number;
  total?: number;
  page?: number;
  totalPages?: number;
  data: ServerJob[];
}

interface JobOneResponse {
  message?: string;
  data: ServerJob;
}

interface ServerInspectionProperty {
  _id?: string;
  title?: string;
  state?: string;
  city?: string;
  streetAddress?: string;
  rent?: string | number;
  status?: string;
  availability?: string;
  category?: string;
  propertyType?: string;
}

interface ServerInspection {
  _id: string;
  landLordId?: ServerOwner | string | null;
  propertyId?: ServerInspectionProperty | string | null;
  inspectorId?: ServerOwner | string | null;
  createdAt?: string;
}

interface InspectionsResponse {
  message?: string;
  count?: number;
  data: ServerInspection[];
}

// ---------- helpers ----------

/** A Mongo _id starts with its creation time (first 8 hex characters). */
const dateFromObjectId = (id: string) => {
  const secs = parseInt(id.slice(0, 8), 16);
  return Number.isFinite(secs) ? new Date(secs * 1000).toISOString() : "";
};

const asOwner = (v: ServerOwner | string | null | undefined): ServerOwner | null =>
  v && typeof v === "object" ? v : null;

const idOf = (v: ServerOwner | string | null | undefined) =>
  asOwner(v)?._id ?? (typeof v === "string" ? v : "");

const titleCase = (s?: string) =>
  (s ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

/** gallery can be [url, url] or [[url, url]]: flatten it into one list of links */
const flattenLinks = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.flatMap(flattenLinks)
    : typeof v === "string" && v
      ? [v]
      : [];

// ---------- KYC ----------

type KycKind = "landlord" | "agency" | "hr" | "artisan";

/** Remembers which kind each KYC id is, so by-id, approve and delete can use the right endpoint */
const kycKinds = new Map<string, KycKind>();

/** Tells which kind of record this is from the account field it carries */
const kindOf = (k: ServerKyc): KycKind =>
  k.artisanId
    ? "artisan"
    : k.employerId
      ? "hr"
      : k.jobAgencyId
        ? "agency"
        : k.landLordId
          ? "landlord"
          : k.companyName
            ? "agency"
            : "landlord";

const KIND_LABEL: Record<KycKind, string> = {
  landlord: "Landlord",
  agency: "Agency",
  hr: "Employer",
  artisan: "Artisan",
};

/** Server record -> the shape the admin screens already use */
const toKyc = (k: ServerKyc): Kyc => {
  const kind = kindOf(k);
  kycKinds.set(k._id, kind);

  // in the list, the account is an object; by id, it is just the id
  const account =
    kind === "artisan"
      ? k.artisanId
      : kind === "hr"
        ? k.employerId
        : kind === "agency"
          ? k.jobAgencyId
          : k.landLordId;
  const owner = asOwner(account);
  const phone = owner?.phoneNumber ?? k.phoneNumber;

  // what goes in the brackets after the role, e.g. "Agency (Acme Ltd)" or "Artisan (Plumber)"
  const detail = kind === "artisan" ? tradeFromApi(k.primaryTrade) : kind === "landlord" ? "" : k.companyName;
  const years = k.yearsOfExperience != null ? Number(k.yearsOfExperience) : NaN;
  const props = k.NumberOfProperties != null ? Number(k.NumberOfProperties) : NaN;

  return {
    id: k._id,
    userId: idOf(account),
    name: k.fullLegalName || owner?.fullName || "",
    email:
      (kind === "artisan" ? k.email : kind === "landlord" ? "" : k.workEmail) ||
      owner?.email ||
      owner?.workEmail ||
      "",
    phone: phone != null ? String(phone) : "",
    verified: !!k.kycVerified,
    submittedAt: k.createdAt ?? dateFromObjectId(k._id),
    docType: `${KIND_LABEL[kind]}${detail ? ` (${detail})` : ""}`,
    docUrl: k.identification || k.businessDocument || "",
    selfie: k.selfie,
    jobTitle: k.jobTitle,
    workEmail: k.workEmail ?? owner?.workEmail,
    companyName: k.companyName,
    registrationNumber: k.registrationNumber,
    registrationAddress: k.registrationAddress ?? k.registeredAddress,
    companyWebsite: k.companyWebsite,
    organizationSize: k.organizationSize,
    businessDocument: k.businessDocument,
    primaryTrade: k.primaryTrade,
    location: k.cityOrLocation,
    yearsOfExperience: Number.isFinite(years) ? years : undefined,
    availability: kind === "artisan" ? k.availability : undefined,
    about: k.aboutYourWork,
    dateOfBirth: k.DateOfBirth,
    homeAddress: k.HomeAddress,
    city: k.city,
    propertyAddress: k.propertyAddress,
    numberOfProperties: Number.isFinite(props) ? props : undefined,
    ownershipType: k.ownershipType,
  };
};

const fetchKycList = async (path: string): Promise<Kyc[]> => {
  const res = await api.get<KycListResponse>(path);
  return (Array.isArray(res?.data) ? res.data : [])
    .filter((k) => !!k && !!k._id)
    .map(toKyc);
};

/**
 * Runs several list requests side by side. One that fails is skipped, so the others
 * still show. It only throws when every one of them failed (so the screen can say why).
 */
const tolerant = async (jobs: Promise<Kyc[]>[]): Promise<Kyc[]> => {
  const results = await Promise.allSettled(jobs);
  const ok: Kyc[][] = [];
  let firstError: unknown = null;
  for (const r of results) {
    if (r.status === "fulfilled") ok.push(r.value);
    else if (!firstError) firstError = r.reason;
  }
  if (ok.length === 0 && firstError) throw firstError;

  const byId = new Map<string, Kyc>();
  for (const list of ok) for (const k of list) byId.set(k.id, k);
  return [...byId.values()];
};

/**
 * Landlord + agency + HR (employer) + artisan KYC, one entry per id.
 * The dashboard asks for several lists at once, so requests that overlap share one fetch.
 */
let allKycInFlight: Promise<Kyc[]> | null = null;
const fetchAllKyc = (): Promise<Kyc[]> => {
  if (allKycInFlight) return allKycInFlight;
  const run = tolerant([
    fetchKycList("/api/v1/admin/getKyc"),
    fetchKycList("/api/v1/admin/getAllAgencyKyc"),
    fetchKycList("/api/v1/admin/getAllHr"),
    fetchKycList("/api/v1/admin/allArtisanKyc"),
  ]);
  allKycInFlight = run;
  const clear = () => {
    if (allKycInFlight === run) allKycInFlight = null;
  };
  run.then(clear, clear);
  return run;
};

/**
 * Runs an action against the right KYC endpoint for this record.
 * The kind we remember goes first; the others are tried only when the server says
 * "not found" (meaning we asked the wrong one). Any other error is real and is thrown.
 */
const tryKinds = async <T>(id: string, run: (kind: KycKind) => Promise<T>): Promise<T> => {
  const known = kycKinds.get(id);
  const defaults: KycKind[] = ["landlord", "agency", "hr", "artisan"];
  const order = known ? [known, ...defaults.filter((k) => k !== known)] : defaults;

  let firstError: unknown = null;
  for (const kind of order) {
    try {
      return await run(kind);
    } catch (e) {
      if (!firstError) firstError = e;
      const notFound = e instanceof ApiError && e.status === 404;
      if (!notFound) throw e;
    }
  }
  throw firstError;
};

const byIdPath = (kind: KycKind, safe: string) =>
  kind === "artisan"
    ? `/api/v1/admin/artisanKycById/${safe}`
    : kind === "hr"
      ? `/api/v1/admin/getHrKycById/${safe}`
      : kind === "agency"
        ? `/api/v1/admin/getAgencyById/${safe}`
        : `/api/v1/admin/landLordKycById/${safe}`;

const updatePath = (kind: KycKind, safe: string) =>
  kind === "artisan"
    ? `/api/v1/admin/updateArtisanKyc/${safe}`
    : kind === "hr"
      ? `/api/v1/admin/updateHrKyc/${safe}`
      : kind === "agency"
        ? `/api/v1/admin/updateAgencyKyc/${safe}`
        : `/api/v1/admin/updateKycStatus/${safe}`;

const deletePath = (kind: KycKind, safe: string) =>
  kind === "artisan"
    ? `/api/v1/admin/deleteArtisanKyc/${safe}`
    : kind === "hr"
      ? `/api/v1/admin/deleteHrKyc/${safe}`
      : kind === "agency"
        ? `/api/v1/admin/deleteAgencyKyc/${safe}`
        : `/api/v1/admin/deleteKyc/${safe}`;

// ---------- users ----------

const fetchUsers = async (): Promise<User[]> => {
  const res = await api.get<UsersResponse>("/api/v1/admin/getAllUsers");
  // the server sometimes sends the text "null" instead of a real null
  const real = (v?: string | null) => (v && v !== "null" ? v : undefined);

  return (Array.isArray(res?.data) ? res.data : [])
    .filter((u) => !!u && !!u._id && !u.isDeleted)
    .map((u) => ({
      id: u._id,
      name: u.fullName || "Unnamed",
      email: u.email ?? "",
      phone: u.phoneNumber != null ? String(u.phoneNumber) : "",
      joinedAt: u.createdAt ?? dateFromObjectId(u._id),
      role: real(u.role) ?? real(u.roleForHome) ?? real(u.roleForJob),
      verified: u.isVerified,
      blocked: u.isBlocked,
      image: u.image || undefined,
    }));
};

// ---------- properties ----------

/**
 * Server property -> the shape the admin screens use.
 * propertiesByLandLord does not send the landlord id, so it is passed in as a fallback.
 */
const toProperty = (
  p: ServerProperty,
  landlordNames: Map<string, string>,
  fallbackLandlordId = "",
): Property => {
  const landlordId = idOf(p.landLordId) || fallbackLandlordId;
  const images = flattenLinks(p.gallery);
  const videos = flattenLinks(p.video).map(playableVideo);
  // "status" is the most recent flag; fall back to "availability"
  const flag = (p.status || p.availability || "").toLowerCase();

  return {
    id: p._id,
    title: p.title || "Untitled property",
    address:
      [p.streetAddress, p.city, p.state]
        .map((x) => titleCase(x))
        .filter(Boolean)
        .join(", ") || "—",
    price: Number(p.rent) || 0,
    available: flag === "available",
    image: images[0] ?? "",
    videos,
    images,
    bedrooms: p.beds ?? 0,
    bathrooms: p.baths ?? 0,
    area: p.area ?? 0,
    about: p.description ?? "",
    amenities: Array.isArray(p.amenities) ? p.amenities : [],
    landlordId,
    landlordName: asOwner(p.landLordId)?.fullName || landlordNames.get(landlordId) || "",
    createdAt: p.createdAt ?? dateFromObjectId(p._id),
    propertyType: p.propertyType,
  };
};

/** landlord names come from the users list; a failure there must not break properties */
const loadNames = async () => {
  const users = await fetchUsers().catch(() => [] as User[]);
  return new Map(users.map((u) => [u.id, u.name]));
};

const fetchProperties = async (): Promise<Property[]> => {
  const [res, names] = await Promise.all([
    api.get<PropertiesResponse>("/api/v1/admin/allProperty"),
    loadNames(),
  ]);
  return (Array.isArray(res?.data) ? res.data : [])
    .filter((p) => !!p && !!p._id && !p.isDeleted)
    .map((p) => toProperty(p, names));
};

const fetchPropertiesByLandlord = async (landlordId: string): Promise<Property[]> => {
  const [res, names] = await Promise.all([
    api.get<PropertiesResponse>(
      `/api/v1/admin/propertiesByLandLord/${encodeURIComponent(landlordId)}`,
    ),
    loadNames(),
  ]);
  return (Array.isArray(res?.data) ? res.data : [])
    .filter((p) => !!p && !!p._id && !p.isDeleted)
    .map((p) => toProperty(p, names, landlordId));
};

// ---------- inspections ----------

/** Server inspection -> the shape the admin screens use */
const toInspection = (i: ServerInspection, fallbackLandlordId = ""): Inspection => {
  const p = i.propertyId && typeof i.propertyId === "object" ? i.propertyId : null;
  const who = asOwner(i.inspectorId);
  const flag = (p?.status || p?.availability || "").toLowerCase();

  return {
    id: i._id,
    landlordId: idOf(i.landLordId) || fallbackLandlordId,
    createdAt: i.createdAt ?? dateFromObjectId(i._id),
    property: p
      ? {
          id: p._id ?? "",
          title: p.title || "Untitled property",
          address:
            [p.streetAddress, p.city, p.state]
              .map((x) => titleCase(x))
              .filter(Boolean)
              .join(", ") || "—",
          price: Number(p.rent) || 0,
          available: flag === "available",
          type: titleCase(p.propertyType || p.category) || undefined,
        }
      : typeof i.propertyId === "string" && i.propertyId
        ? { id: i.propertyId, title: "Property", address: "—", price: 0, available: false }
        : null,
    inspector: who
      ? {
          id: who._id ?? "",
          name: who.fullName || "Unnamed",
          email: who.email ?? "",
          phone: who.phoneNumber != null ? String(who.phoneNumber) : "",
        }
      : null,
  };
};

const sortNewest = (list: Inspection[]) =>
  list.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));

const fetchInspections = async (path: string, fallbackLandlordId = ""): Promise<Inspection[]> => {
  const res = await api.get<InspectionsResponse>(path);
  return sortNewest(
    (Array.isArray(res?.data) ? res.data : [])
      .filter((i) => !!i && !!i._id)
      .map((i) => toInspection(i, fallbackLandlordId)),
  );
};

/**
 * The status text sent to /changeJobStatus.
 * Only "closed" is confirmed by your sample request. "open" is a guess:
 * CHECK IT AGAINST YOUR BACKEND and edit the right-hand side.
 */
export const JOB_STATUS = {
  open: "open",
  closed: "closed",
} as const;

interface JobStatusResponse {
  message?: string;
  data: { _id: string; status?: string };
}

const toJob = (j: ServerJob): AdminJob => ({
  id: j._id,
  posterId: idOf(j.posterId),
  title: j.jobTitle ?? "",
  about: j.aboutJob ?? "",
  description: j.description ?? "",
  qualification: j.qualification ?? "",
  experience: j.experience ?? "",
  createdAt: j.createdAt ?? dateFromObjectId(j._id),
  status: j.status,
  image: firstImage(j.image),
});

const emptyJobsPage = (page: number): AdminJobsPage => ({
  jobs: [],
  count: 0,
  total: 0,
  page,
  totalPages: 0,
});

export const adminApi = {
  /** GET getKyc + getAllAgencyKyc + getAllHr + allArtisanKyc (one failing never hides the rest) */
  kyc: async (): Promise<Kyc[]> => fetchAllKyc(),

    /** GET /api/v1/admin/allJobs?page=1&limit=20: one page of every job posted */
  jobs: async ({
    page = 1,
    limit = 20,
  }: { page?: number; limit?: number } = {}): Promise<AdminJobsPage> => {
    try {
      const res = await api.get<JobsResponse>("/api/v1/admin/allJobs", {
        params: { page, limit },
      });
      const jobs = (Array.isArray(res?.data) ? res.data : [])
        .filter((j) => !!j && !!j._id)
        .map(toJob);
      return {
        jobs,
        count: res?.count ?? jobs.length,
        total: res?.total ?? jobs.length,
        page: res?.page ?? page,
        totalPages: res?.totalPages ?? 1,
      };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return emptyJobsPage(page); // none yet
      throw e;
    }
  },

    /** GET /api/v1/admin/oneJob/{jobId}: one job */
  job: async (id: string): Promise<AdminJob> => {
    const res = await api.get<JobOneResponse>(
      `/api/v1/admin/oneJob/${encodeURIComponent(id)}`,
    );
    if (!res?.data?._id) {
      throw new ApiError("We could not find what you asked for.", 404);
    }
    return toJob(res.data);
  },

    /** GET /api/v1/admin/getByAgent/{posterId}?page=1&limit=10: one page of the jobs one poster has posted */
  jobsByPoster: async (
    posterId: string,
    { page = 1, limit = 10 }: { page?: number; limit?: number } = {},
  ): Promise<AdminJobsPage> => {
    try {
      const res = await api.get<JobsResponse>(
        `/api/v1/admin/getByAgent/${encodeURIComponent(posterId)}`,
        { params: { page, limit } },
      );
      const jobs = (Array.isArray(res?.data) ? res.data : [])
        .filter((j) => !!j && !!j._id)
        .map(toJob);
      return {
        jobs,
        count: res?.count ?? jobs.length,
        total: res?.total ?? jobs.length,
        page: res?.page ?? page,
        totalPages: res?.totalPages ?? 1,
      };
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return emptyJobsPage(page); // none yet
      throw e;
    }
  },

    /** PATCH /api/v1/admin/changeJobStatus/{jobId} with { status } */
  setJobStatus: async (
    id: string,
    status: string,
  ): Promise<{ id: string; status: string }> => {
    const res = await api.patch<JobStatusResponse>(
      `/api/v1/admin/changeJobStatus/${encodeURIComponent(id)}`,
      { status },
    );
    if (!res?.data?._id) {
      throw new ApiError("We could not update this job. Please try again.", 500);
    }
    return { id: res.data._id, status: res.data.status ?? status };
  },

  /** DELETE /api/v1/admin/deleteJob/{jobId} */
  deleteJob: async (id: string): Promise<void> => {
    await api.delete(`/api/v1/admin/deleteJob/${encodeURIComponent(id)}`);
  },

  /**
   * GET /api/v1/admin/landLordKycById/{kycId}  (landlord)
   * GET /api/v1/admin/getAgencyById/{kycId}    (agency)
   * GET /api/v1/admin/getHrKycById/{kycId}     (HR / employer)
   * GET /api/v1/admin/artisanKycById/{kycId}   (artisan)
   */
  kycById: async (id: string): Promise<Kyc> => {
    const safe = encodeURIComponent(id);
    return tryKinds(id, async (kind) => {
      const res = await api.get<KycOneResponse>(byIdPath(kind, safe));
      if (!res?.data?._id) {
        throw new ApiError("We could not find what you asked for.", 404);
      }
      return toKyc(res.data);
    });
  },

  /**
   * Verified landlords + verified agencies + verified HR + verified artisans.
   * Anything verified in the combined list is added too, as a safety net.
   */
  verifiedKyc: async (): Promise<Kyc[]> =>
    tolerant([
      fetchKycList("/api/v1/admin/getVerifiedKyc"),
      fetchKycList("/api/v1/admin/getVerifiedAgencies"),
      fetchKycList("/api/v1/admin/getVerifiedHr"),
      fetchKycList("/api/v1/admin/getVerifiedArtisanKyc"),
      fetchAllKyc().then((all) => all.filter((k) => k.verified)),
    ]),

  /**
   * Every record that is not verified yet.
   * HR and artisans also come from their own endpoints, so they still show
   * if the combined list is missing them.
   */
  unverifiedKyc: async (): Promise<Kyc[]> =>
    tolerant([
      fetchAllKyc().then((all) => all.filter((k) => !k.verified)),
      fetchKycList("/api/v1/admin/getUnverifiedHr"),
      fetchKycList("/api/v1/admin/unverifiedKyc"),
    ]),

  /**
   * Approves (verifies) a KYC.
   * PUT   /api/v1/admin/updateKycStatus/{kycId}   (landlord)
   * PATCH /api/v1/admin/updateAgencyKyc/{kycId}   (agency)
   * PATCH /api/v1/admin/updateHrKyc/{kycId}       (HR / employer)
   * PATCH /api/v1/admin/updateArtisanKyc/{kycId}  (artisan)
   */
  setKycStatus: async (id: string): Promise<Kyc> => {
    const safe = encodeURIComponent(id);
    const body = { kycVerified: true };
    return tryKinds(id, async (kind) => {
      const res =
        kind === "landlord"
          ? await api.put<KycOneResponse>(updatePath(kind, safe), body)
          : await api.patch<KycOneResponse>(updatePath(kind, safe), body);
      if (!res?.data?._id) {
        throw new ApiError("We could not update this KYC. Please try again.", 500);
      }
      return toKyc(res.data);
    });
  },

  /**
   * Deletes a KYC.
   * DELETE /api/v1/admin/deleteKyc/{kycId}         (landlord)
   * DELETE /api/v1/admin/deleteAgencyKyc/{kycId}   (agency)
   * DELETE /api/v1/admin/deleteHrKyc/{kycId}       (HR / employer)
   * DELETE /api/v1/admin/deleteArtisanKyc/{kycId}  (artisan)
   */
  deleteKyc: async (id: string): Promise<void> => {
    const safe = encodeURIComponent(id);
    await tryKinds(id, async (kind) => {
      await api.delete(deletePath(kind, safe));
    });
    kycKinds.delete(id);
  },

  /** GET /api/v1/admin/getAllUsers */
  users: async (): Promise<User[]> => fetchUsers(),

  /** DELETE /api/v1/admin/deleteUser/{userId} with { reason } */
  deleteUser: async (id: string, reason: string): Promise<void> => {
    await request(`/api/v1/admin/deleteUser/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: { reason },
    });
  },

  /** GET /api/v1/admin/allProperty */
  properties: async (): Promise<Property[]> => fetchProperties(),

  /** GET /api/v1/admin/propertiesByLandLord/{landLordId} */
  propertiesByLandlord: async (id: string): Promise<Property[]> =>
    fetchPropertiesByLandlord(id),

  /** DELETE /api/v1/admin/deleteProperty/{propertyId} with { reason } */
  deleteProperty: async (id: string, reason: string): Promise<void> => {
    await request(`/api/v1/admin/deleteProperty/${encodeURIComponent(id)}`, {
      method: "DELETE",
      body: { reason },
    });
  },

  /** GET /api/v1/admin/allInspections */
  inspections: async (): Promise<Inspection[]> =>
    fetchInspections("/api/v1/admin/allInspections"),

  /** GET /api/v1/admin/getInspectionsByAgent/{landlordId} */
  inspectionsByLandlord: async (landlordId: string): Promise<Inspection[]> =>
    fetchInspections(
      `/api/v1/admin/getInspectionsByAgent/${encodeURIComponent(landlordId)}`,
      landlordId,
    ),
};