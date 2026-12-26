import { Href, router } from "expo-router";
import { Alert } from "react-native";
import { useAgencyVerification } from "./api/queries/agency";
import { useEmployerVerification } from "./api/queries/employer";

export type PostJobStatus =
  | "loading"
  | "error"
  | "none"
  | "review"
  | "verified";

/**
 * Employers (and job agencies) can only post jobs once their KYC is verified.
 * An employer can be a company or a job agency: whichever one is verified counts.
 *
 *   const { requireKyc } = usePostJobGuard();
 *   onPress={() => requireKyc(() => router.push("/jobs/post"))}
 */
export const usePostJobGuard = () => {
  const employer = useEmployerVerification();
  const agency = useAgencyVerification();

  const status: PostJobStatus =
    employer.status === "verified" || agency.status === "verified"
      ? "verified"
      : employer.status === "review" || agency.status === "review"
        ? "review"
        : employer.status === "loading" || agency.status === "loading"
          ? "loading"
          : employer.status === "error" && agency.status === "error"
            ? "error"
            : "none";

  const canPost = status === "verified";

  /** Tells the person why they can't post yet */
  const showBlocked = () => {
    if (status === "loading") {
      Alert.alert(
        "One moment",
        "We are checking your verification. Please try again shortly.",
      );
    } else if (status === "error") {
      Alert.alert(
        "Could not check your verification",
        "Please check your connection and try again.",
      );
    } else if (status === "review") {
      Alert.alert(
        "Verification in review",
        "You can post jobs once your verification is approved. This usually takes 24–48 hours.",
      );
    } else {
      Alert.alert(
        "Verify your account first",
        "Complete employer verification to post jobs.",
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Get verified",
            onPress: () =>
              router.push("/employer/personal-information" as Href),
          },
        ],
      );
    }
  };

  /** Runs `onAllowed` only when the KYC is verified, otherwise explains why not */
  const requireKyc = (onAllowed: () => void) => {
    if (canPost) onAllowed();
    else showBlocked();
  };

  return { status, canPost, requireKyc, showBlocked };
};
