import React, { ReactNode, createContext, useContext, useMemo, useState } from "react";
import { RENTAL_AVAILABILITY_LABELS, YEARS_LABELS } from "../../lib/api/rental";

export const YEARS = YEARS_LABELS;
export const AVAILABILITY = RENTAL_AVAILABILITY_LABELS;

export interface PickedId {
  uri: string;
  name: string;
}

interface KycState {
  // Step 1
  fullName: string;
  setFullName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  city: string;
  setCity: (v: string) => void;

  // Step 2
  years: string;
  setYears: (v: string) => void;
  availability: string;
  setAvailability: (v: string) => void;
  about: string;
  setAbout: (v: string) => void;

  // Step 3
  idImage: PickedId | null;
  setIdImage: (v: PickedId | null) => void;
  selfieUri: string | null;
  setSelfieUri: (v: string | null) => void;

  // Step 4
  confirmed: boolean;
  setConfirmed: (v: boolean) => void;
}

const KycContext = createContext<KycState | undefined>(undefined);

export const KycProvider = ({ children }: { children: ReactNode }) => {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [years, setYears] = useState("");
  const [availability, setAvailability] = useState("");
  const [about, setAbout] = useState("");
  const [idImage, setIdImage] = useState<PickedId | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const value = useMemo<KycState>(
    () => ({
      fullName, setFullName, phone, setPhone, email, setEmail, city, setCity,
      years, setYears, availability, setAvailability, about, setAbout,
      idImage, setIdImage, selfieUri, setSelfieUri, confirmed, setConfirmed,
    }),
    [fullName, phone, email, city, years, availability, about, idImage, selfieUri, confirmed],
  );

  return <KycContext.Provider value={value}>{children}</KycContext.Provider>;
};

export const useKyc = () => {
  const ctx = useContext(KycContext);
  if (!ctx) throw new Error("useKyc must be used inside <KycProvider>");
  return ctx;
};
