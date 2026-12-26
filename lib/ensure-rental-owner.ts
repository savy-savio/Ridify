import { isApiError } from "./api/client";
import { userApi } from "./api/user";
import { SEARCHING_FOR_API, toRoleBody } from "./api/values";
import { useAuthStore } from "../store/auth-store";
import { useOnboardingStore } from "../store/onboarding-store";
import { useUserStore } from "../store/user-store";

/**
 * The server said this account is not a rental owner, e.g.
 * "Unauthorized: Only rental owners can submit KYC".
 */
export const isNotRentalOwnerError = (e: unknown) =>
  isApiError(e) &&
  (e.status === 401 || e.status === 403) &&
  /only\s+(rental\s+)?owners?|rental\s+owners?\s+can/i.test(e.message);

/**
 * Saves "I am a rental owner" on the server for the signed-in account, then
 * gets a fresh access token (the role may be read from the token).
 *
 *   POST /api/v1/user/whatAreYouLookingFor  { searchingFor: "rental" }
 *   POST /api/v1/user/roleSelect            { roleForRental: "owner" }
 *
 * Throws the server's own message if either fails, so the reason is visible.
 */
export const ensureRentalOwnerRole = async () => {
  // the server needs "what are you looking for" saved before a role
  await userApi.whatAreYouLookingFor({ searchingFor: SEARCHING_FOR_API.rental });
  useOnboardingStore.setState({ searchingFor: "rental", searchingForSynced: true });

  const res = await userApi.roleSelect(toRoleBody("owner"));
  useOnboardingStore.setState({ role: "owner", roleSynced: true });

  const profile = useUserStore.getState().profile;
  if (profile) {
    useUserStore.setState({
      profile: {
        ...profile,
        roleForRental: res.data?.roleForRental ?? "owner",
        searchingFor: res.data?.searchingFor ?? profile.searchingFor,
      },
    });
  }

  // If the server reads the role from the token, the old token does not have it yet
  try {
    await useAuthStore.getState().refresh();
  } catch {
    /* keep the current token */
  }
};