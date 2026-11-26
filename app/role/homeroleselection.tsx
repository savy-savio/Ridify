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

type RoleId = "home" | "landlord";

const ROLES: RoleOption<RoleId>[] = [
  {
    id: "home",
    title: "Looking for a Home",
    description: "Browse verified rentals across Nigeria",
    icon: "home",
    kyc: false,
  },
  {
    id: "landlord",
    title: "Landlord/Property Agent",
    description: "List and manage your properties",
    icon: "key",
    kyc: true,
  },
];

const HomeRoleSelection = () => {
  const [selected, setSelected] = useState<RoleId | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { setRole } = useRole();

  const handleContinue = async () => {
    if (!selected || submitting) return;

    // saved on the phone after the user signs in
    useOnboardingStore.getState().setRole(selected);
    setRole(selected);

    // first-time onboarding (no account yet): same flow as before
    if (!useAuthStore.getState().token) {
      router.push(
        selected === "landlord"
          ? "/landlord/personalinformation"
          : "/create-account",
      );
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

export default HomeRoleSelection;