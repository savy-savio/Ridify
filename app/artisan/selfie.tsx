import React from "react";
import { useKyc } from "../../components/artisan/kyc-context";
import SelfieCapture from "../../components/artisan/selfie-capture";

export default function Selfie() {
  const { setSelfieUri } = useKyc();
  return <SelfieCapture onConfirm={setSelfieUri} />;
}