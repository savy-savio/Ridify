import type { Href } from "expo-router";
import type { UserRole } from "../app/context/rolecontext";
import { useArtisanStore } from "../store/artisan-store";
import { useEmployerStore } from "../store/employer-store";
import { useOnboardingStore } from "../store/onboarding-store";
import { Profile, useUserStore } from "../store/user-store";
import { agencyApi } from "./api/agency";
import { artisanApi } from "./api/artisan";
import { employerApi } from "./api/employer";
import { rentalApi } from "./api/rental";
import {
  appRoleFromRentalValue,
  fromApiSearchingFor,
  isAdminRole,
  normalizeAppRole,
  roleFromAccountRole,
  roleFromServer,
  SearchingFor,
} from "./api/values";

export interface Destination {
  href: Href;
  role: UserRole;
}

const clean = (v?: string | null) => (v ?? "").trim().toLowerCase();

// Roles the server may give every new account. They are not a choice the user made.
const GENERIC_ROLES = ["", "user", "customer"];

/**
 * Has this user actually chosen a role? True when the server has a saved
 * role (roleForHome / roleForJob, or an account role such as "tenant"), or
 * when a role picked in the app has been saved to the server.
 */
const hasRole = (profile: Profile | null) => {
  // roleFromServer ignores the default roleForHome: "user" every new account gets
  const savedChoice =
    roleFromServer(
      profile ?? {},
      fromApiSearchingFor(profile?.searchingFor),
    ) !== null;
  const accountRole = roleFromAccountRole(profile?.role);
  const namedAccountRole =
    !!accountRole && !GENERIC_ROLES.includes(clean(profile?.role));
  const onboarding = useOnboardingStore.getState();
  const syncedLocalChoice = !!onboarding.role && onboarding.roleSynced;
  return savedChoice || namedAccountRole || syncedLocalChoice;
};

/** True when the destination is one of the role selection screens */
export const isRoleSelectionRoute = (href: Href) =>
  typeof href === "string" && href.startsWith("/role/");

/**
 * Has this artisan already submitted their KYC? Asks the server first
 * (GET /api/v1/artisan/getArtisanKyc). If the server can't be reached, falls
 * back to the flag saved on this phone.
 */
const artisanHasSubmittedKyc = async (email: string) => {
  try {
    return !!(await artisanApi.getKyc());
  } catch {
    return !!useArtisanStore.getState().get(email);
  }
};

/**
 * Has this employer OR job agency already submitted their KYC? Both use the
 * same screens, so ask both servers:
 *   GET /api/v1/hr/getEmployerKyc
 *   GET /api/v1/agency/getJobAgencyKyc
 * If the servers can't be reached, falls back to the flag saved on this phone.
 */
const employerHasSubmittedKyc = async (email: string) => {
  try {
    const [employer, agency] = await Promise.all([
      employerApi.getKyc(),
      agencyApi.getKyc(),
    ]);
    return !!employer || !!agency;
  } catch {
    return !!useEmployerStore.getState().get(email);
  }
};

/**
 * Has this rental owner already submitted their KYC? Asks the server first
 * (GET /api/v1/rental/getKyc). If the server can't be reached, assume not.
 */
const rentalOwnerHasSubmittedKyc = async () => {
  try {
    return !!(await rentalApi.getKyc());
  } catch {
    return false;
  }
};

/**
 * Decides where a signed-in user should land: first from the `role` the server
 * sent at login, then from what they picked in onboarding (saved on this phone).
 * A user with no role is sent to choose one.
 */
export const getPostLoginDestination = async (): Promise<Destination> => {
  const onboarding = useOnboardingStore.getState();
  const profile = useUserStore.getState().profile;

  // The role the server sent at login decides the dashboard. A generic role
  // ("user", "customer") is only the account default, so it says nothing:
  // roleForHome / roleForJob and the onboarding choice decide instead.
  const accountRole = GENERIC_ROLES.includes(clean(profile?.role))
    ? null
    : roleFromAccountRole(profile?.role);
  if (accountRole === "admin" || isAdminRole(profile?.roleForHome)) {
    return { href: "/admin", role: null };
  }

  // Rentals: the server's roleForRental ("rentalUser" | "owner"), or what was
  // just picked on this phone. Checked before the landlord role because the
  // word "owner" would otherwise be read as a landlord.
  // (a rental owner whose profile has no roleForRental yet is still recognised:
  // the account role is "owner" and they are searching for rentals)
  const serverSearching = fromApiSearchingFor(profile?.searchingFor);
  const ownerByAccount =
    clean(profile?.role) === "owner" && serverSearching === "rental";

  // The server gives EVERY account roleForRental: "rentalUser" as a default,
  // so on its own it proves nothing (see serverRentalChosen below). If the account
  // is clearly on the home or work side (searchingFor, or a role like "jobSeeker"),
  // ignore it.
  const clearlyNotRental =
    serverSearching === "home" ||
    serverSearching === "work" ||
    (!!accountRole &&
      accountRole !== "rentalUser" &&
      accountRole !== "landlord");

  // roleForRental: "rentalUser" is only the default every new account gets, so it
  // counts once they chose rentals. "owner" is never a default, so it always counts.
  const serverRental = appRoleFromRentalValue(profile?.roleForRental);
  const serverRentalChosen =
    serverRental === "owner" ||
    (serverRental === "rentalUser" && serverSearching === "rental")
      ? serverRental
      : null;

  const rentalRole = clearlyNotRental
    ? null
    : (serverRentalChosen ??
      (ownerByAccount ? "owner" : null) ??
      (onboarding.searchingFor === "rental"
        ? appRoleFromRentalValue(onboarding.role)
        : null));
  if (rentalRole === "owner") {
    // KYC not submitted yet -> the KYC form, otherwise straight to the rentals dashboard
    const submitted = await rentalOwnerHasSubmittedKyc();
    return {
      href: (submitted
        ? "/rentaldashboard/home"
        : "/rental/personal-information") as Href,
      role: "owner",
    };
  }
  if (rentalRole === "rentalUser") {
    return { href: "/rentaldashboard/home" as Href, role: "rentalUser" };
  }

  if (accountRole === "landlord") {
    return { href: "/landlarddashboard/home" as Href, role: "landlord" };
  }

  // No role yet -> role selection. If we already know whether they are looking
  // for a home or for work, open the "Who are you?" screen for that; otherwise
  // start from "What are you looking for?".
  if (!hasRole(profile)) {
    const known: SearchingFor | null =
      fromApiSearchingFor(profile?.searchingFor) ?? onboarding.searchingFor;
    if (known === "home")
      return { href: "/role/homeroleselection", role: null };
    if (known === "work")
      return { href: "/role/workroleselection", role: null };
    if (known === "rental")
      return { href: "/role/rentalroleselection", role: null };
    return { href: "/role/selection", role: null };
  }

  // They have a role: use the account role when we know it, otherwise what the
  // user picked in onboarding.
  // (normalizeAppRole turns any server value, e.g. "jobAgent" or "realtor", into an app role)
  const roleId = normalizeAppRole(
    accountRole ??
      onboarding.role ??
      roleFromServer(profile ?? {}, fromApiSearchingFor(profile?.searchingFor)),
  );
  let searchingFor: SearchingFor | null = accountRole
    ? accountRole === "home"
      ? "home"
      : "work"
    : (onboarding.searchingFor ?? fromApiSearchingFor(profile?.searchingFor));

  // role known but "looking for" missing -> work it out from the role
  if (!searchingFor && roleId) {
    searchingFor = roleId === "home" || roleId === "landlord" ? "home" : "work";
  }

  // hasn't chosen what they're looking for -> selection screen
  if (!searchingFor) return { href: "/role/selection", role: null };

  // looking for a home
  if (searchingFor === "home") {
    if (roleId === "landlord") {
      return { href: "/landlord/personalinformation", role: "landlord" }; // KYC
    }
    if (roleId === "home")
      return { href: "/userdashboard/home" as Href, role: "home" };
    return { href: "/role/homeroleselection", role: null }; // picked home, no role yet
  }

  // looking for work
  if (roleId === "artisan") {
    // KYC not submitted yet -> KYC form, otherwise straight to Jobs
    const submitted = await artisanHasSubmittedKyc(profile?.email ?? "");
    return submitted
      ? { href: "/artisandashboard/home" as Href, role: "artisan" }
      : { href: "/artisan/personal-information", role: "artisan" };
  }
  if (roleId === "employer") {
    // KYC (employer or agency) not submitted yet -> KYC form, otherwise Jobs
    const submitted = await employerHasSubmittedKyc(profile?.email ?? "");
    return submitted
      ? { href: "/employerdashboard/home" as Href, role: "employer" }
      : { href: "/employer/personal-information", role: "employer" };
  }
  if (roleId === "work")
    return { href: "/jobseekerdashboard/jobs" as Href, role: "work" };
  return { href: "/role/workroleselection", role: null }; // picked work, no role yet
};
