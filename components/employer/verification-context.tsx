import React, { ReactNode, createContext, useContext, useMemo, useState } from "react";

/** A photo of a document the user picked */
export interface PickedDoc {
  uri: string;
  name: string;
}

export type AccountType = "employer" | "agency";

export const ACCOUNT_TYPES: {
  id: AccountType;
  title: string;
  description: string;
}[] = [
  { id: "employer", title: "Employer", description: "I hire for my own company" },
  { id: "agency", title: "Job agency", description: "I recruit on behalf of clients" },
];

export const ORG_SIZES = [
  "1–10 employees",
  "11–50 employees",
  "51–200 employees",
  "201–500 employees",
  "500+ employees",
];

interface VerificationState {
  // Step 1
  accountType: AccountType;
  setAccountType: (v: AccountType) => void;
  fullName: string;
  setFullName: (v: string) => void;
  jobTitle: string;
  setJobTitle: (v: string) => void;
  workEmail: string;
  setWorkEmail: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;

  // Step 2
  companyName: string;
  setCompanyName: (v: string) => void;
  registrationNumber: string;
  setRegistrationNumber: (v: string) => void;
  registeredAddress: string;
  setRegisteredAddress: (v: string) => void;
  website: string;
  setWebsite: (v: string) => void;
  orgSize: string;
  setOrgSize: (v: string) => void;

  // Step 3
  idImage: PickedDoc | null;
  setIdImage: (v: PickedDoc | null) => void;
  businessDoc: PickedDoc | null;
  setBusinessDoc: (v: PickedDoc | null) => void;
  selfieUri: string | null;
  setSelfieUri: (v: string | null) => void;

  // Step 4
  confirmed: boolean;
  setConfirmed: (v: boolean) => void;

  /** Clears everything (for "Submit another verification") */
  reset: () => void;
}

const VerificationContext = createContext<VerificationState | undefined>(undefined);

export const VerificationProvider = ({ children }: { children: ReactNode }) => {
  const [accountType, setAccountType] = useState<AccountType>("employer");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [companyName, setCompanyName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registeredAddress, setRegisteredAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [orgSize, setOrgSize] = useState("");

  const [idImage, setIdImage] = useState<PickedDoc | null>(null);
  const [businessDoc, setBusinessDoc] = useState<PickedDoc | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const reset = () => {
    setAccountType("employer");
    setFullName("");
    setJobTitle("");
    setWorkEmail("");
    setPhone("");
    setCompanyName("");
    setRegistrationNumber("");
    setRegisteredAddress("");
    setWebsite("");
    setOrgSize("");
    setIdImage(null);
    setBusinessDoc(null);
    setSelfieUri(null);
    setConfirmed(false);
  };

  const value = useMemo<VerificationState>(
    () => ({
      accountType,
      setAccountType,
      fullName,
      setFullName,
      jobTitle,
      setJobTitle,
      workEmail,
      setWorkEmail,
      phone,
      setPhone,
      companyName,
      setCompanyName,
      registrationNumber,
      setRegistrationNumber,
      registeredAddress,
      setRegisteredAddress,
      website,
      setWebsite,
      orgSize,
      setOrgSize,
      idImage,
      setIdImage,
      businessDoc,
      setBusinessDoc,
      selfieUri,
      setSelfieUri,
      confirmed,
      setConfirmed,
      reset,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      accountType,
      fullName,
      jobTitle,
      workEmail,
      phone,
      companyName,
      registrationNumber,
      registeredAddress,
      website,
      orgSize,
      idImage,
      businessDoc,
      selfieUri,
      confirmed,
    ],
  );

  return (
    <VerificationContext.Provider value={value}>
      {children}
    </VerificationContext.Provider>
  );
};

export const useVerification = () => {
  const ctx = useContext(VerificationContext);
  if (!ctx) throw new Error("useVerification must be used inside <VerificationProvider>");
  return ctx;
};
