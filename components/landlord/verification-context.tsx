import React, { ReactNode, createContext, useContext, useMemo, useState } from "react";

/** The ID photo the landlord picked */
export interface PickedId {
  uri: string;
  name: string;
}

export const OWNERSHIP_TYPES = [
  "Sole owner",
  "Joint owner",
  "Family property",
  "Company / Business",
  "Managing for the owner",
];

interface VerificationState {
  // Step 1: personal information
  fullName: string;
  setFullName: (v: string) => void;
  dob: string; // DD/MM/YYYY
  setDob: (v: string) => void;
  homeAddress: string;
  setHomeAddress: (v: string) => void;
  city: string;
  setCity: (v: string) => void;

  // Step 2: property details
  propertyAddress: string;
  setPropertyAddress: (v: string) => void;
  numberOfProperties: string;
  setNumberOfProperties: (v: string) => void;
  ownershipType: string;
  setOwnershipType: (v: string) => void;

  // Step 3: identity
  idImage: PickedId | null;
  setIdImage: (v: PickedId | null) => void;
  selfieUri: string | null;
  setSelfieUri: (v: string | null) => void;

  // Step 4: review
  confirmed: boolean;
  setConfirmed: (v: boolean) => void;
}

const VerificationContext = createContext<VerificationState | undefined>(undefined);

export const VerificationProvider = ({ children }: { children: ReactNode }) => {
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [homeAddress, setHomeAddress] = useState("");
  const [city, setCity] = useState("");

  const [propertyAddress, setPropertyAddress] = useState("");
  const [numberOfProperties, setNumberOfProperties] = useState("");
  const [ownershipType, setOwnershipType] = useState("");

  const [idImage, setIdImage] = useState<PickedId | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const value = useMemo<VerificationState>(
    () => ({
      fullName,
      setFullName,
      dob,
      setDob,
      homeAddress,
      setHomeAddress,
      city,
      setCity,
      propertyAddress,
      setPropertyAddress,
      numberOfProperties,
      setNumberOfProperties,
      ownershipType,
      setOwnershipType,
      idImage,
      setIdImage,
      selfieUri,
      setSelfieUri,
      confirmed,
      setConfirmed,
    }),
    [
      fullName,
      dob,
      homeAddress,
      city,
      propertyAddress,
      numberOfProperties,
      ownershipType,
      idImage,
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