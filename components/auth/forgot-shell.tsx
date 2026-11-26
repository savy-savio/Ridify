import { Href, router } from "expo-router";
import React, { ReactNode } from "react";
import { AuthFooter, AuthScreen } from "./auth-ui";

export const goToSignIn = () => {
  if (router.canDismiss()) router.dismissAll();
  router.replace("/login" as Href);
};

interface ShellProps {
  title: string;
  subtitle: ReactNode;
  headerRight?: ReactNode;
  children: ReactNode;
}

/** Shared frame for the forgot-password screens (same dark design as login). */
const ForgotShell = ({ title, subtitle, headerRight, children }: ShellProps) => (
  <AuthScreen
    title={title}
    subtitle={subtitle}
    headerRight={headerRight}
    footer={
      <AuthFooter
        text="Remembered it?"
        linkText="Log in"
        onPress={goToSignIn}
      />
    }
  >
    {children}
  </AuthScreen>
);

export default ForgotShell;