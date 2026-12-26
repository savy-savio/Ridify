import { useRentalKyc } from "./api/queries/rental";
import { appRoleFromRentalValue } from "./api/values";
import { userIdFromToken } from "./token-user-id";
import { useRole } from "../app/context/rolecontext";
import { useAuthStore } from "../store/auth-store";
import { useOnboardingStore } from "../store/onboarding-store";
import { useUserStore } from "../store/user-store";

/** The signed-in user's id (from the saved profile, or from the access token) */
export const useMyId = () => {
  const token = useAuthStore((s) => s.token);
  const profileId = useUserStore((s) => s.profile?.id);
  return profileId || userIdFromToken(token);
};

/**
 * Is this user a rental owner (someone who lists items) rather than a renter?
 * The server's roleForRental wins, then what was picked on this phone.
 */
export const useIsRentalOwner = () => {
  const { role } = useRole();
  const serverRole = useUserStore((s) => appRoleFromRentalValue(s.profile?.roleForRental));
  const pickedRole = useOnboardingStore((s) =>
    s.searchingFor === "rental" ? appRoleFromRentalValue(s.role) : null,
  );
  const current = serverRole ?? pickedRole;
  if (current) return current === "owner";
  return role === "owner";
};

/**
 * Everything the owner screens need about "me": the ids a listing's
 * rentalOwnerId may match, and the KYC (with its verified flag).
 */
export const useRentalOwnerInfo = () => {
  const myId = useMyId();
  const kyc = useRentalKyc();
  const ownerId = kyc.data?.rentalOwnerId || myId;
  return {
    myId,
    ownerId,
    kyc: kyc.data,
    kycLoading: kyc.isLoading,
    kycError: kyc.isError,
    kycVerified: !!kyc.data?.kycVerified,
    refetchKyc: kyc.refetch,
    /** true when the listing belongs to me */
    isMine: (rentalOwnerId?: string) =>
      !!rentalOwnerId && (rentalOwnerId === ownerId || rentalOwnerId === myId),
  };
};
