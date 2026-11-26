import React from "react";
import SelfieCapture from "../../components/artisan/selfie-capture";
import { useVerification } from "../../components/employer/verification-context";

export default function Selfie() {
  const { setSelfieUri } = useVerification();
  return <SelfieCapture onConfirm={setSelfieUri} />;
}
