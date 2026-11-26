import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import Onboarding from "./components/Onboarding";

const screen3 = () => {
  return (
    <Onboarding
      image={require("@/assets/onboarding/onboarding3.jpg")}
      // icon={<HomeIcon width={22} height={22} />}
      title="TRUST, BUILT IN"
      description="Every landlord, agent and employer is verified. Chat, inspect and hire with confidence."
      currentPage={3}
      totalPages={3}
      onNext={async () => {
        await AsyncStorage.setItem("hasSeenOnboarding", "true");
        router.replace("/welcome");
      }}
    />
  );
};

export default screen3;