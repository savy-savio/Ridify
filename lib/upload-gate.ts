import { Href, router } from "expo-router";
import { Alert } from "react-native";
import type { LandlordVerification } from "./api/queries/landlord";

/**
 * Runs `proceed` only when the landlord's KYC is approved. Otherwise it tells
 * them why, and (if they have not applied yet) offers to start verification.
 */
export const guardUpload = (
  status: LandlordVerification,
  proceed: () => void,
) => {
  switch (status) {
    case "verified":
      proceed();
      return;
    case "loading":
      Alert.alert(
        "One moment",
        "We are checking your verification status. Please try again in a moment.",
      );
      return;
    case "error":
      Alert.alert(
        "Could not check your verification",
        "Please check your connection and try again.",
      );
      return;
    case "review":
      Alert.alert(
        "Verification in review",
        "You can upload properties once your landlord verification is approved. This usually takes 24–48 hours.",
      );
      return;
    default:
      Alert.alert(
        "Verify your account first",
        "Complete landlord verification to start uploading properties.",
        [
          { text: "Not now", style: "cancel" },
          {
            text: "Get verified",
            onPress: () => router.push("/landlord/personalinformation" as Href),
          },
        ],
      );
  }
};