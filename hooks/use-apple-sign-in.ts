import { router } from "expo-router";
import { useState } from "react";
import { useRole } from "../app/context/rolecontext";
import { useAppleSignInMutation } from "../lib/api/apple-auth";
import { getErrorMessage } from "../lib/api/client";
import { roleFromServer } from "../lib/api/values";
import { getPostLoginDestination } from "../lib/post-login-route";
import { useOnboardingStore } from "../store/onboarding-store";
import { useUserStore } from "../store/user-store";

/** Everything that happens when someone taps "Sign in with Apple" */
export const useAppleSignIn = () => {
  const mutation = useAppleSignInMutation();
  const { setRole } = useRole();
  const [error, setError] = useState("");

  const signIn = async () => {
    if (mutation.isPending) return;
    setError("");
    try {
      const res = await mutation.mutateAsync();
      if (!res) return; // the person cancelled

      // First sign-in after onboarding: save the choices made before the account existed
      const me = useUserStore.getState().profile;
      if (!me?.searchingFor && !roleFromServer(me ?? {})) {
        await useOnboardingStore.getState().syncToServer();
      }
      const { href, role } = await getPostLoginDestination();
      setRole(role);
      router.replace(href);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return { signIn, loading: mutation.isPending, error };
};