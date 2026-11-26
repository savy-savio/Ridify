import { router } from "expo-router";
import Onboarding from "./components/Onboarding";

const screen2 = () => {
  return (
    <Onboarding
      image={require("@/assets/onboarding/onboarding2.jpg")}
      // icon={<HomeIcon width={22} height={22} />}
      title="LAND QUALITY WORK"
      description="Discover artisan and skilled job opportunities across Nigeria — with verified employers."
      currentPage={2}
      totalPages={3}
      onNext={() => router.push("/onboarding/screen3")}
    />
  );
};

export default screen2;
