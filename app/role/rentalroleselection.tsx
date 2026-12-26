import { router } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { RoleOption, RolePicker } from "../../components/auth/role-picker";
import {
  getPostLoginDestination,
  isRoleSelectionRoute,
} from "../../lib/post-login-route";
import { useAuthStore } from "../../store/auth-store";
import { useOnboardingStore } from "../../store/onboarding-store";
import { useRole } from "../context/rolecontext";

type RoleId = "rentalUser" | "owner";

const ROLES: RoleOption<RoleId>[] = [
  {
    id: "rentalUser",
    title: "Looking to Rent",
    description: "Rent cars, equipment, electronics and everyday items",
    icon: "search",
    kyc: false,
  },
  {
    id: "owner",
    title: "Rental Owner",
    description: "List your items and earn from renting them out",
    icon: "key",
    kyc: true,
  },
];

const RentalRoleSelection = () => {
  const [selected, setSelected] = useState<RoleId | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { setRole } = useRole();

  const handleContinue = async () => {
    if (!selected || submitting) return;

    // saved on the phone after the user signs in
    useOnboardingStore.getState().setRole(selected);
    setRole(selected);

    // first-time onboarding (no account yet): owners fill in their KYC after sign-up
    if (!useAuthStore.getState().token) {
      router.push("/create-account");
      return;
    }

    // already signed in: save now, then send them to their screen
    setSubmitting(true);
    const failure = await useOnboardingStore.getState().syncToServer();
    setSubmitting(false);
    const { href } = await getPostLoginDestination();
    // still no saved role (e.g. no connection): stay here instead of looping
    if (isRoleSelectionRoute(href)) {
      Alert.alert(
        "Could not save your choice",
        failure ?? "Please check your connection and try again.",
      );
      return;
    }
    router.replace(href);
  };

  return (
    <RolePicker
      roles={ROLES}
      selected={selected}
      onSelect={setSelected}
      onContinue={handleContinue}
      submitting={submitting}
    />
  );
};

export default RentalRoleSelection;
