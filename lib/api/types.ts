// Shapes of the requests and responses of /api/v1/user

export interface UserSummary {
  fullName: string;
  email: string;
  phoneNumber: string;
}

export interface MessageResponse {
  message: string;
}

// ---------- auth ----------

export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface RegisterResponse extends MessageResponse {
  data: UserSummary;
}

export interface VerifyOtpRequest {
  email: string;
  otp: string;
}

export interface ResendOtpRequest {
  email: string;
}

export interface ResendOtpResponse extends MessageResponse {
  data: UserSummary;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

export interface LoginRequest {
  emailOrPhoneNumber: string;
  password: string;
}

export interface LoginResponse extends MessageResponse {
  accessToken?: string;
  token?: string;
  refreshToken?: string; // only if the server sends it in the body
  // the login response already includes the saved profile and role
  data?: {
    _id?: string;
    fullName?: string;
    email?: string;
    phoneNumber?: string | number;
    /** "admin", "landlord", ... decides which dashboard opens */
    role?: string | null;
    image?: string | null;
    imagePublicId?: string | null;
    searchingFor?: string | null;
    roleForHome?: string | null;
    roleForJob?: string | null;
    roleForRental?: string | null;
  };
}

export interface RefreshResponse {
  message?: string;
  accessToken?: string;
  token?: string;
  refreshToken?: string;
}

export interface ChangePasswordRequest {
  password: string;
  newPassword: string;
  confirmPassword: string;
}

// ---------- onboarding choices ----------

/** Body of POST /api/v1/user/roleSelect (send only the fields you need) */
export interface RoleSelectRequest {
  roleForHome?: string; // e.g. "landlord"
  roleForJob?: string; // e.g. "artisan"
  roleForRental?: string; // "rentalUser" | "owner"
  categoryForArtisan?: string; // e.g. "plumber"
}

export interface RoleSelectResponse extends MessageResponse {
  data: {
    _id?: string;
    fullName?: string;
    email?: string;
    searchingFor?: string | null;
    role?: string | null;
    roleForHome?: string | null;
    roleForJob?: string | null;
    roleForRental?: string | null;
    categoryForArtisan?: string | null;
  };
}

/** Body of POST /api/v1/user/whatAreYouLookingFor */
export interface WhatAreYouLookingForRequest {
  searchingFor: string; // "findAHome" | "findAJob"
}

export interface WhatAreYouLookingForResponse extends MessageResponse {
  searchingFor?: string;
}

// ---------- profile ----------

export interface UpdateUserResponse extends MessageResponse {
  data: {
    fullName?: string;
    image?: string;
  };
}

export interface GetUserResponse extends MessageResponse {
  info: {
    // the API spells this "fullname" in this response; both are accepted
    fullname?: string;
    fullName?: string;
    email?: string;
    phoneNumber?: string | number; // the API sends this as a number
    searchingFor?: string | null;
    roleForHome?: string | null;
    roleForJob?: string | null;
    roleForRental?: string | null;
    categoryForJob?: string | null;
    role?: string | null;
  };
  img?: string | null;
}

/** A photo picked with expo-image-picker, ready to upload */
export interface PickedImage {
  uri: string;
  name: string;
  type: string;
}

// ---------- landlord KYC ----------

export interface LandlordKyc {
  landLordId: string;
  fullLegalName: string;
  DateOfBirth: string; // "1990-05-21"
  HomeAddress: string;
  city: string;
  propertyAddress: string;
  NumberOfProperties: number;
  ownershipType: string; // e.g. "soleOwner"
  identification: string; // image URL
  identificationPublicId: string;
  selfie: string; // image URL
  selfiePublicId: string;
  kycVerified: boolean;
}

export interface LandlordKycResponse extends MessageResponse {
  data: LandlordKyc;
}

export interface SubmitLandlordKycInput {
  fullLegalName: string;
  dob: string; // DD/MM/YYYY, as typed in the app
  homeAddress: string;
  city: string;
  propertyAddress: string;
  numberOfProperties: number;
  ownershipLabel: string; // the label picked in the app, e.g. "Sole owner"
  identification: { uri: string; name?: string };
  selfie: { uri: string; name?: string };
}

// ---------- landlord properties ----------

/** Full property record returned after an upload or update */
export interface LandlordProperty {
  _id?: string;
  landLordId: string;
  landLordKycId: string;
  title: string;
  propertyType: string; // e.g. "apartment"
  category?: string; // e.g. "rent"
  beds: number;
  baths: number;
  area: number | string; // number on upload, e.g. "120 sqm" on update
  description: string;
  state: string;
  city: string;
  streetAddress: string;
  rent: number | string; // the server sends text, e.g. "4500000"
  availability?: string; // older listings
  status?: string; // newer listings: "available" | "unAvailable" ...
  gallery: (string | string[])[]; // a list inside a list, e.g. [["https://..."]]
  galleryPublicId: string[];
  video?: unknown; // optional: link(s) to the property video
  videoPublicId?: unknown;
  createdAt?: string;
  amenities: string[];
}

/** One row of GET /api/v1/landlord/getProperties */
export interface LandlordPropertySummary {
  _id: string;
  title: string;
  rent: number;
  city: string;
  state: string;
  streetAddress: string;
  availability?: string; // getProperties / getArchivedProperties
  status?: string;
  archive?: boolean;
  isDeleted?: boolean;
  gallery: unknown; // a list, or a list inside a list
  createdAt: string;
}

/** GET /api/v1/landlord/getArchivedProperties */
export interface ArchivedPropertiesResponse extends MessageResponse {
  count: number;
  data: LandlordPropertySummary[];
}

/** GET /api/v1/landlord/getByStatus */
export interface PropertiesByStatusResponse extends MessageResponse {
  count: number;
  data: LandlordPropertySummary[];
}

/** Values the getAllByStatus endpoint accepts */
export type PropertyListStatus = "available" | "rented" | "sold" | "pending";

/** One row of GET /api/v1/landlord/getAllByStatus (note: "price", no photos) */
export interface PropertyStatusItem {
  _id: string;
  title: string;
  category: string;
  status: string;
  city: string;
  state: string;
  price: number;
  createdAt: string;
}

/** GET /api/v1/landlord/getAllByStatus (paginated) */
export interface PropertiesPageResponse extends MessageResponse {
  count: number; // rows on this page
  total: number; // rows across all pages
  page: number;
  totalPages: number;
  data: PropertyStatusItem[];
}

/** GET /api/v1/landlord/viewStats/{propertyId} */
export interface PropertyViewStats {
  _id: string;
  title: string;
  totalViews: number;
  uniqueViews: number;
  last30Days: { date: string; newViewers: number }[];
}

export interface PropertyViewStatsResponse extends MessageResponse {
  data: PropertyViewStats;
}

export interface PropertyResponse extends MessageResponse {
  data: LandlordProperty;
}

export interface MyPropertiesResponse extends MessageResponse {
  count: number;
  total?: number;
  page?: number;
  totalPages?: number;
  data: LandlordPropertySummary[];
}

/**
 * What the app passes in. propertyType, availability and amenities are the
 * labels shown in the app (e.g. "Available now"); landlord.ts turns them into
 * the values the server stores.
 */
export interface UploadPropertyInput {
  title: string;
  propertyType: string;
  category?: string; // defaults to "rent"
  beds: number;
  baths: number;
  area: number;
  description: string;
  state: string;
  city: string;
  streetAddress: string;
  rent: string; // commas allowed, e.g. "2,000,000"
  availability: string;
  amenities: string[];
  gallery: { uri: string; name?: string }[]; // 1 to 5 local images
  /** Optional: one property video (a file on the phone) */
  video?: { uri: string; name?: string; mimeType?: string } | null;
}

// ---------- artisan KYC ----------

export interface ArtisanKyc {
  artisanId: string;
  fullLegalName: string;
  phoneNumber: string;
  email: string;
  cityOrLocation: string;
  primaryTrade: string;
  yearsOfExperience: number;
  availability: string;
  aboutYourWork: string;
  identification: string; // image URL
  identificationPublicId: string;
  selfie: string; // image URL
  selfiePublicId: string;
  kycVerified: boolean;
}

export interface ArtisanKycResponse extends MessageResponse {
  data: ArtisanKyc;
}

export interface SubmitArtisanKycInput {
  fullLegalName: string;
  phoneNumber: string;
  email: string;
  cityOrLocation: string;
  primaryTrade: string; // e.g. "Plumber"
  experienceLabel: string; // label picked in the app, e.g. "4-7 years"
  availabilityLabel: string; // label picked in the app, e.g. "Available immediately"
  aboutYourWork: string;
  identification: { uri: string; name?: string };
  selfie: { uri: string; name?: string };
}

// ---------- rental owner KYC ----------

export interface RentalKyc {
  _id?: string;
  rentalOwnerId?: string;
  fullLegalName: string;
  phoneNumber: string;
  email: string;
  cityOrLocation: string;
  yearsInBusiness: number;
  availability: string;
  aboutYourWork: string;
  identification: string; // image URL
  identificationPublicId?: string;
  selfie: string; // image URL
  selfiePublicId?: string;
  kycVerified: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface RentalKycResponse extends MessageResponse {
  data: RentalKyc;
}

export interface SubmitRentalKycInput {
  fullLegalName: string;
  phoneNumber: string;
  email: string;
  cityOrLocation: string;
  yearsLabel: string; // label picked in the app, e.g. "4-7 years"
  availabilityLabel: string; // label picked in the app, e.g. "Available now"
  aboutYourWork: string;
  identification: { uri: string; name?: string };
  selfie: { uri: string; name?: string };
}

// ---------- employer KYC ----------

export interface EmployerKyc {
  employerId: string;
  fullLegalName: string;
  jobTitle: string;
  roleInCompany?: string;
  companyEmail?: string;
  phoneNumber?: string;
  workEmail?: string; // older submissions
  companyName: string;
  companyType?: string;
  industry?: string;
  yearFounded?: number;
  aboutTheCompany?: string;
  registrationNumber: string;
  taxId?: string;
  officeAddress?: string;
  registeredAddress?: string; // older submissions
  city?: string;
  state?: string;
  country?: string;
  companyWebsite?: string;
  linkedIn?: string;
  instagram?: string;
  xTwitter?: string;
  whatDoYouHireFor?: string;
  organizationSize: string | number;
  companyLogo?: string; // image URL
  proofOfAddress?: string; // image URL
  identification: string; // image URL
  identificationPublicId: string;
  businessDocument: string; // image URL
  businessDocumentPublicId: string;
  selfie: string; // image URL
  selfiePublicId: string;
  kycVerified: boolean;
}

export interface EmployerKycResponse extends MessageResponse {
  data: EmployerKyc;
}

export interface SubmitEmployerKycInput {
  // person
  fullLegalName: string;
  jobTitle: string;
  roleInCompany: string; // owner | director | hr_manager | recruiter
  companyEmail: string;
  phoneNumber: string;
  // company
  companyName: string;
  companyType: string;
  industry: string;
  yearFounded?: string; // optional, 1800 up to this year
  aboutTheCompany: string;
  registrationNumber: string;
  taxId?: string; // optional
  organizationSizeLabel: string; // label picked in the app, e.g. "11–50 employees"
  // location
  officeAddress: string;
  city: string;
  state: string;
  country: string;
  // links (all optional, must be http(s))
  companyWebsite?: string;
  linkedIn?: string;
  instagram?: string;
  xTwitter?: string;
  whatDoYouHireFor?: string; // optional
  // files (one each)
  identification: { uri: string; name?: string };
  selfie: { uri: string; name?: string };
  businessDocument: { uri: string; name?: string };
  companyLogo?: { uri: string; name?: string };
  proofOfAddress?: { uri: string; name?: string };
}

// ---------- job agency KYC ----------

export interface AgencyKyc {
  jobAgencyId: string;
  fullLegalName: string;
  jobTitle: string;
  workEmail: string;
  phoneNumber: string;
  companyName: string;
  registrationNumber: string;
  registrationAddress: string;
  companyWebsite?: string;
  organizationSize: string; // e.g. "11-50"
  identification: string; // image URL
  identificationPublicId: string;
  businessDocument: string; // image URL
  businessDocumentPublicId: string;
  selfie: string; // image URL
  selfiePublicId: string;
  kycVerified: boolean;
}

export interface AgencyKycResponse extends MessageResponse {
  data: AgencyKyc;
}

export interface SubmitAgencyKycInput {
  fullLegalName: string;
  jobTitle: string;
  workEmail: string;
  phoneNumber: string;
  companyName: string;
  registrationNumber: string;
  registrationAddress: string;
  companyWebsite?: string; // optional
  organizationSizeLabel: string; // label picked in the app, e.g. "11–50 employees"
  identification: { uri: string; name?: string };
  selfie: { uri: string; name?: string };
  businessDocument: { uri: string; name?: string };
}

// ---------- user: browse homes ----------

/** Values the getPropertiesByCategory endpoint accepts */
export type PropertyCategory = "apartment" | "studio" | "serviced" | "shop";

/** One home on GET /api/v1/user/dashboard (has photos and "rent") */
/** One home on GET /api/v1/user/dashboard */
/** One home on GET /api/v1/user/dashboard (has photos, an optional video and "rent") */
export interface DashboardProperty {
  _id: string;
  /** the owner: just the id text, or { _id, fullName } */
  landLordId?: string | { _id: string; fullName?: string };
  landLordKycId?: string;
  title: string;
  rent: string | number; // the server sends text, e.g. "2000000"
  city: string;
  state: string;
  streetAddress?: string;
  gallery: (string | string[])[]; // flat list, or a list inside a list: [["https://..."]]
  galleryPublicId?: (string | string[])[];
  video?: (string | string[])[]; // optional: links to the property video(s)
  videoPublicId?: (string | string[])[];
  category?: string;
  propertyType?: string;
  beds?: number;
  baths?: number;
  area?: number;
  description?: string;
  amenities?: string[];
  status?: string; // "available" | "unAvailable" ...
  availability?: string; // old records only
  archive?: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  deletionReason?: string | null;
  totalViews?: number;
  uniqueViews?: number;
  createdAt?: string;
  updatedAt?: string;
}

/** One artisan service on the "findWork" dashboard (GET /api/v1/user/dashboard) */
export interface DashboardArtisan {
  _id: string;
  artisanId?: string;
  /** the artisan's name (the rental dashboard sends artisanId as { _id, fullName }) */
  artisanName?: string;
  service: string;
  category?: string;
  engagement?: string;
  /** "available" | "notAvailable" (older services may not have it) */
  availability?: string;
  description?: string;
  area?: string;
  cityState?: string;
  rate?: number | string;
  rateType?: string;
  whatsIncluded?: string[];
  photos?: (string | string[])[];
  video?: (string | string[])[];
  createdAt?: string;
}

/** A service row as the server sends it: artisanId may be { _id, fullName } */
export type RawDashboardArtisan = Omit<DashboardArtisan, "artisanId"> & {
  artisanId?: unknown;
};

/** The `data` of the dashboard in its newest shape */
export interface DashboardData {
  /** rental items (owner is in rentalOwnerId) */
  rentals?: { rentalOwnerId?: unknown }[];
  /** artisan services (artisan is in artisanId) */
  services?: RawDashboardArtisan[];
  properties?: DashboardProperty[];
  jobs?: JobPost[];
  artisans?: DashboardArtisan[];
}

/**
 * The dashboard has answered in a few shapes over time:
 *   newest:   { data: { properties, jobs, artisans } }
 *   findAHome (older): { data: [homes] }
 *   findWork  (older): { data: [jobs], artisans: [services], properties: [homes] }
 * The app cleans this up in userPropertyApi.getDashboard, so screens should read
 * `homes`, `jobs` and `artisans` and never worry about where the server put them.
 */
export interface UserDashboardResponse extends MessageResponse {
  type: string; // "findAHome" | "findWork"
  count: number;
  data: DashboardData | DashboardProperty[];
  artisans: DashboardArtisan[];
  properties: DashboardProperty[];
  jobs: JobPost[];
  /** Added by the app: the homes, wherever the server put them */
  homes: DashboardProperty[];
  /** Added by the app: user id -> full name, for landlords, rental owners, artisans and job posters */
  names?: Record<string, string>;
}

/**
 * One row of GET /api/v1/user/getPropertiesByCategory (and the search endpoints).
 * The server now sends the FULL record (rent, gallery, beds, ...), older versions only
 * sent "price", so every extra field is optional.
 */
export interface CategoryProperty {
  _id: string;
  title: string;
  category: string;
  city: string;
  state: string;
  price?: number | string; // old servers
  rent?: number | string; // current server sends text, e.g. "4500000"
  createdAt?: string;
  gallery?: unknown; // a list inside a list, e.g. [["https://..."]]
  video?: unknown; // optional video link(s)
  propertyType?: string;
  beds?: number | string;
  baths?: number | string;
  area?: number | string;
  description?: string;
  amenities?: string[];
  status?: string;
  archive?: boolean;
  isDeleted?: boolean;
}

export interface PropertiesByCategoryResponse extends MessageResponse {
  count: number; // rows on this page
  total: number; // rows across all pages
  page: number;
  totalPages: number;
  data: CategoryProperty[];
}

// ---------- user: search homes and browse artisans ----------

/** GET /api/v1/user/getByLocation returns the same rows as getPropertiesByCategory */
export type PropertiesBySearchResponse = PropertiesByCategoryResponse;

/** Values the getArtisansByCategory endpoint accepts (spelled exactly as the server lists them) */
export type ArtisanCategory =
  | "Electrician"
  | "Plumber"
  | "Painter"
  | "HVAC"
  | "Carpenter"
  | "Curlinary"
  | "Security"
  | "welder"
  | "mechanic"
  | "cleaner"
  | "tailor/fashionDesigner"
  | "otherSkilledWork";

/** One row of GET /api/v1/user/getArtisansByCategory */
export interface ArtisanListItem {
  _id: string;
  fullName: string;
  image?: string;
  // getArtisansByCategory only sends _id, fullName and image, so the rest are optional
  categoryForJob?: string;
  categoryForArtisan?: string;
  city?: string;
  state?: string;
  createdAt?: string;
}

export interface ArtisansByCategoryResponse extends MessageResponse {
  count: number; // rows on this page
  total: number; // rows across all pages
  page: number;
  totalPages: number;
  data: ArtisanListItem[];
}

// ---------- saved properties ----------

/** The property details sent inside a saved record */
export interface SavedPropertySummary {
  _id: string;
  title: string;
  city: string;
  state: string;
  price: number; // the app fills this in from "rent" (the server sends rent as text)
  rent?: string | number;
  gallery?: (string | string[])[];
  video?: (string | string[])[];
  category?: string;
  propertyType?: string;
  beds?: number;
  baths?: number;
  status?: string;
  archive?: boolean;
  isDeleted?: boolean;
}

export interface SavedRecord {
  _id: string;
  user: string;
  property: SavedPropertySummary;
  createdAt: string;
}

/** POST /api/v1/saved/saveProperty/{propertyId} */
export interface SavePropertyResponse {
  success: boolean;
  message: string;
  data: {
    _id: string;
    user: string;
    property: string; // just the property id here
    createdAt: string;
  };
}

/** DELETE /api/v1/saved/unSaveProperty/{propertyId} */
export interface UnsavePropertyResponse {
  success: boolean;
  message: string;
}

/** GET /api/v1/saved/getAllSaved */
export interface SavedListResponse {
  success: boolean;
  count: number;
  data: SavedRecord[];
}

/** GET /api/v1/saved/getOneSaved/{propertyId} */
export interface OneSavedResponse {
  success: boolean;
  data: SavedRecord;
}

/* ---------------------------- Inspections ---------------------------- */

/** pending / approved / declined ... (the server may add more, so any text is allowed) */
export type InspectionStatus =
  | "pending"
  | "approved"
  | "declined"
  | "completed"
  | "cancelled"
  | (string & {});

/** The property summary the server attaches to an inspection */
export interface InspectionProperty {
  _id: string;
  title: string;
  description?: string;
  state?: string;
  city?: string;
  streetAddress?: string;
  rent?: number | string;
  status?: string;
  category?: string;
}

/** The landlord or the person who asked to inspect */
export interface InspectionPerson {
  _id: string;
  fullName: string;
  email?: string;
  phoneNumber?: string | number;
}

/**
 * One inspection request.
 * Depending on the endpoint, propertyId / landLordId / inspectorId is either the full
 * object or just the id text, so always read them with asProperty() / asPerson().
 */
export interface Inspection {
  _id: string;
  propertyId: InspectionProperty | string;
  landLordId: InspectionPerson | string;
  inspectorId: InspectionPerson | string;
  preferredDate: string; // ISO text, e.g. "2026-11-20T10:00:00.000Z"
  preferredTime: string; // e.g. "10:00 AM"
  message?: string;
  status: InspectionStatus;
  declineReason?: string;
  createdAt?: string;
}

/** POST /api/v1/inspection/createInspection */
export interface CreateInspectionInput {
  propertyId: string;
  preferredDate: string;
  preferredTime: string;
  message?: string;
}

/** PATCH /api/v1/inspection/updateInspections/{id} */
export interface UpdateInspectionStatusInput {
  status: InspectionStatus;
  declineReason?: string;
}

export interface InspectionResponse {
  message: string;
  data: Inspection;
}

export interface InspectionsResponse {
  message: string;
  count: number;
  data: Inspection[];
}

// ---------- artisan services & service requests ----------

/** What the post flow hands to artisanApi.uploadService */
export interface UploadArtisanServiceInput {
  service: string; // the title, e.g. "Residential plumbing"
  engagement: string; // id picked in the app: gig | contract | part-time | full-time
  description: string;
  area: string;
  cityState: string;
  rate: string; // digits only, e.g. "15000"
  rateUnit: string; // as shown in the app, e.g. "/day"
  whatsIncluded: string[]; // one item per entry
  photos: { uri: string; name?: string; mimeType?: string }[]; // 1 to 5 local images
  video?: { uri: string; name?: string; mimeType?: string }; // optional, one video
}

/** POST /api/v1/artisan/myservices -> data */
export interface ArtisanService {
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
  createdAt: string;
  video?: string;
}

export interface ArtisanServiceResponse extends MessageResponse {
  data: ArtisanService;
}

/** What the request screen hands to artisanApi.createApplication */
export interface CreateServiceRequestInput {
  artisanId: string;
  preferredDate: string; // "2026-11-20T10:00:00.000Z"
  preferredTime: string; // "10:00 AM"
  message: string;
}

/** POST /api/v1/artisan/createApplication/{artisanId} -> data */
export interface ServiceRequest {
  _id: string;
  artisanId: string;
  userId: string;
  preferredDate: string;
  preferredTime: string;
  message: string;
  status: string; // "pending" to start with
}

export interface ServiceRequestResponse extends MessageResponse {
  data: ServiceRequest;
}

// ---------- service requests received by the artisan ----------

/** The person who sent the request (the server fills this in) */
export interface ApplicationClient {
  _id: string;
  fullName: string;
  email: string;
  phoneNumber: string | number;
}

/** One service request sent to the signed-in artisan */
export interface ArtisanApplication {
  _id: string;
  artisanId: string;
  userId: ApplicationClient | string; // an object, or just the id if the server did not fill it in
  preferredDate: string;
  preferredTime: string;
  message: string;
  status: string; // "pending" to start with
  createdAt?: string;
  declineReason?: string; // set when the artisan declined
}

/** GET /api/v1/artisan/getArtisanApplications */
export interface ArtisanApplicationsResponse extends MessageResponse {
  count: number;
  data: ArtisanApplication[];
}

/** GET /api/v1/artisan/getArtisanInspection/{applicationId} */
export interface ArtisanApplicationResponse extends MessageResponse {
  data: ArtisanApplication;
}

/** PATCH /api/v1/artisan/updateApplication/{applicationId} */
export interface UpdateApplicationStatusInput {
  status: string; // "accepted" | "declined"
  declineReason?: string; // for a decline
}

/** The reply only has the user's id, so load the full request again after it */
export interface ArtisanApplicationUpdateResponse extends MessageResponse {
  data: ArtisanApplication;
}

// ---------- service requests the signed-in user sent to artisans ----------

/** The artisan a request was sent to (the single-request reply fills this in) */
export interface RequestedArtisan {
  _id: string;
  fullLegalName: string;
  PhoneNumber: string | number; // the server spells this one with a capital P
  email: string;
  cityOrLocation: string;
  primaryTrade: string;
  yearsOfExperience: number;
}

/** One service request the signed-in user sent */
export interface MyServiceRequest {
  _id: string;
  artisanId: RequestedArtisan | string; // the list only sends the id, the single request sends the object
  userId: ApplicationClient | string;
  preferredDate: string;
  preferredTime: string;
  message: string;
  status: string; // "pending" to start with
  createdAt?: string;
  declineReason?: string; // set when the artisan declined
}

/** GET /api/v1/artisan/getUsersRequests */
export interface MyServiceRequestsResponse extends MessageResponse {
  count: number;
  data: MyServiceRequest[];
}

/** GET /api/v1/artisan/getUserApplication/{applicationId} */
export interface MyServiceRequestResponse extends MessageResponse {
  data: MyServiceRequest;
}

// ---------- jobs (hiring / vacancies) ----------

export interface PostJobRequest {
  jobTitle: string;
  aboutJob: string;
  description: string;
  qualification: string;
  experience: string;
  /** optional picture for the job posting (one file) */
  image?: ApplyJobFile | null;
}

/** One posted job (the `data` of POST /api/v1/job/postJob) */
export interface JobPost extends Omit<PostJobRequest, "image"> {
  _id: string;
  posterId: string;
  createdAt: string;
  /** link to the job's picture, if one was uploaded */
  image?: string;
  /** open | paused | filled | closed | archived (only if the server sends it) */
  status?: string;
  updatedAt?: string;
}

export interface PostJobResponse extends MessageResponse {
  data: JobPost;
}

/** Status values the app uses for a job */
export type JobStatus = "open" | "paused" | "filled" | "closed" | "archived";

/** PATCH /api/v1/job/changeStatus/{jobId} */
export interface ChangeJobStatusResponse extends MessageResponse {
  data: {
    _id: string;
    posterId: string;
    jobTitle: string;
    status: string;
    updatedAt: string;
  };
}

/** GET /api/v1/job/singleApplication/{applicationId} */
export interface SingleApplicationResponse extends MessageResponse {
  data: JobApplication & {
    /** the title of the job that was applied for */
    jobTitle: string;
  };
}

/** GET /api/v1/job/getByJobId/{jobId}: everyone who applied for one of your jobs */
export interface JobApplicantsResponse extends MessageResponse {
  count: number;
  data: JobApplication[];
}

/** The short job summary inside an application */
export interface ApplicationJobSummary {
  _id: string;
  jobTitle: string;
  aboutJob: string;
  qualification: string;
  experience: string;
  /** open | paused | filled | closed | archived */
  status?: string;
}

/** One application in GET /api/v1/job/allJobsByApplicant */
export interface MyApplication extends Omit<JobApplication, "jobId"> {
  /** null when the employer has deleted the job since you applied */
  jobId: ApplicationJobSummary | null;
}

/** GET /api/v1/job/allJobsByApplicant: the applications the signed-in user sent */
export interface MyApplicationsResponse extends MessageResponse {
  count: number;
  data: MyApplication[];
}

/** DELETE /api/v1/job/deleteJob/{jobId} */
export interface DeleteJobResponse extends MessageResponse {
  data: {
    _id: string;
    posterId: string;
    jobTitle: string;
  };
}

/** A file picked from the phone (CV or cover letter) */
export interface ApplyJobFile {
  uri: string;
  name?: string;
  /** e.g. application/pdf. Taken from the file picker when it knows it */
  mimeType?: string;
}

/** Body of POST /api/v1/job/applyJob/{jobId} (sent as multipart/form-data) */
export interface ApplyJobRequest {
  fullname: string;
  email: string;
  /** Optional note to the employer */
  description?: string;
  cv: ApplyJobFile;
  coverLetter: ApplyJobFile;
}

/** One job application (the `data` of POST /api/v1/job/applyJob/{jobId}) */
export interface JobApplication {
  _id: string;
  applicantId: string;
  jobId: string;
  fullname: string;
  email: string;
  description?: string;
  /** link to the uploaded CV */
  cv: string;
  /** link to the uploaded cover letter */
  coverLetter: string;
  createdAt: string;
}

export interface ApplyJobResponse extends MessageResponse {
  data: JobApplication;
}

/** DELETE /api/v1/job/deleteJob/{jobId} */
// export interface DeleteJobResponse extends MessageResponse {
//   data: {
//     _id: string;
//     posterId: string;
//     jobTitle: string;
//   };
// }

/** GET /api/v1/job/allJobs: the jobs the signed-in user posted */
export interface MyJobsResponse extends MessageResponse {
  count: number;
  data: JobPost[];
}

/** For updates every field is optional: only the ones you pass are sent */
export type UpdatePropertyInput = Partial<UploadPropertyInput>;
