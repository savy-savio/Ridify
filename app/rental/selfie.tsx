import React from "react";
import SelfieCapture from "../../components/artisan/selfie-capture";
import { useKyc } from "../../components/rental/kyc-context";

export default function Selfie() {
  const { setSelfieUri } = useKyc();
  return <SelfieCapture onConfirm={setSelfieUri} />;
}