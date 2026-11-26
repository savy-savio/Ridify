import { router } from "expo-router";
import { useState } from "react";
import { RoleOption, RolePicker } from "../../components/auth/role-picker";
import { useOnboardingStore } from "../../store/onboarding-store";

type RoleId = "home" | "landlord" | "agent" | "realtor";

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
    title: "Landlord",
    description: "List and manage your properties",
    icon: "key",
    kyc: true,
  },
  {
    id: "agent",
    title: "Property Agent",
    description: "Handle listings and inspection",
    icon: "users",
    kyc: true,
  },
  {
    id: "realtor",
    title: "Realtor",
    description: "Buy, Sell and broker properties",
    icon: "trending-up",
    kyc: true,
  },
];

const RoleSelection = () => {
  const [selected, setSelected] = useState<RoleId | null>(null);

  const handleContinue = () => {
    if (!selected) return;
    // saved on the phone after the user signs in
    useOnboardingStore.getState().setRole(selected);
    if (selected === "landlord") {
      router.push("/landlord/personalinformation");
    } else {
      router.push("/create-account");
    }
  };

  return (
    <RolePicker
      roles={ROLES}
      selected={selected}
      onSelect={setSelected}
      onContinue={handleContinue}
    />
  );
};

export default RoleSelection;