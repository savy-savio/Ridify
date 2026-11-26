import { router } from "expo-router";
import Onboarding from "./components/Onboarding";

const screen1 = () => {
  return (
    <Onboarding
      image={require("@/assets/onboarding/onboarding1.jpg")}
      // icon={<HomeIcon width={22} height={22} />}
      title="FIND VERIFIED HOMES"
      description="Browse thousands of Nigerian apartments listed by trusted landlords and agents."
      currentPage={1}
      totalPages={3}
      onNext={() => {
        router.push("/onboarding/screen2");
      }}
    />
  );
};

export default screen1;
