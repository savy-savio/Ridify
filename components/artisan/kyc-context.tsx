import React, { ReactNode, createContext, useContext, useMemo, useState } from "react";
import {
  AVAILABILITY_OPTIONS,
  TRADE_OPTIONS,
} from "../../lib/api/values";

/* ----------------------------- Choices (lists) ---------------------------- */
export const OTHER_TRADE = "Other skilled work";

// The choices come from lib/api/values.ts, so they always match the server's list
export const TRADES = TRADE_OPTIONS.map((o) => o.label);

export const EXPERIENCE = [
  "Less than 1 year",
  "1-3 years",
  "4-7 years",
  "8-10 years",
  "More than 10 years",
];

export const AVAILABILITY = AVAILABILITY_OPTIONS.map((o) => o.label);

const GENERIC_SKILLS = [
  "Installation",
  "Repairs",
  "Maintenance",
  "Troubleshooting",
  "Site inspection",
  "Customer service",
];

// Skill chips change with the trade the artisan picks
export const TRADE_SKILLS: Record<string, string[]> = {
  Electrician: [
    "Installation",
    "Wiring",
    "Repairs",
    "Maintenance",
    "Troubleshooting",
    "Site inspection",
    "Customer service",
  ],
  Carpenter: [
    "Furniture making",
    "Door & window fitting",
    "Roofing",
    "Cabinets",
    "Repairs",
    "Measuring & cutting",
    "Customer service",
  ],
  Plumber: [
    "Pipe fitting",
    "Leak repair",
    "Drainage",
    "Water heaters",
    "Installation",
    "Maintenance",
    "Customer service",
  ],
  Painter: [
    "Interior painting",
    "Exterior painting",
    "Surface preparation",
    "Colour matching",
    "POP & ceiling finish",
    "Customer service",
  ],
  HVAC: [
    "AC installation",
    "AC repair",
    "Gas refilling",
    "Ventilation",
    "Maintenance",
    "Troubleshooting",
    "Customer service",
  ],
  Culinary: [
    "Home cooking",
    "Catering",
    "Baking & pastries",
    "Event meals",
    "Menu planning",
    "Food safety",
  ],
  Security: [
    "Guarding",
    "Surveillance",
    "CCTV installation",
    "Access control",
    "Patrol",
    "Customer service",
  ],
  Welder: [
    "Arc welding",
    "Gas welding",
    "Fabrication",
    "Gates & railings",
    "Metal repair",
    "Blueprint reading",
  ],
  "Tailor / Fashion designer": [
    "Pattern making",
    "Alterations",
    "Custom outfits",
    "Embroidery",
    "Fabric selection",
    "Customer fitting",
  ],
  Mechanic: [
    "Engine repair",
    "Diagnostics",
    "Brake service",
    "Servicing",
    "Auto electrical",
    "Customer service",
  ],
  Cleaner: [
    "Home cleaning",
    "Office cleaning",
    "Deep cleaning",
    "Laundry",
    "Post-construction cleaning",
    "Customer service",
  ],
};

export const skillsForTrade = (trade: string) =>
  TRADE_SKILLS[trade] ?? GENERIC_SKILLS;

export const MAX_WORK_PHOTOS = 6;

/* --------------------------------- State ---------------------------------- */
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
  trade: string;
  setTrade: (v: string) => void;
  customTrade: string;
  setCustomTrade: (v: string) => void;
  experience: string;
  setExperience: (v: string) => void;
  availability: string;
  setAvailability: (v: string) => void;
  about: string;
  setAbout: (v: string) => void;
  skills: string[];
  toggleSkill: (v: string) => void;
  workPhotos: string[];
  addWorkPhotos: (uris: string[]) => void;
  removeWorkPhoto: (uri: string) => void;

  // Step 3
  idImage: PickedId | null;
  setIdImage: (v: PickedId | null) => void;
  selfieUri: string | null;
  setSelfieUri: (v: string | null) => void;

  // Step 4
  confirmed: boolean;
  setConfirmed: (v: boolean) => void;

  /** The trade as the user wants it shown (uses what they typed for "Other") */
  tradeLabel: string;
}

const KycContext = createContext<KycState | undefined>(undefined);

export const KycProvider = ({ children }: { children: ReactNode }) => {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");

  const [trade, setTradeState] = useState("");
  const [customTrade, setCustomTrade] = useState("");
  const [experience, setExperience] = useState("");
  const [availability, setAvailability] = useState("");
  const [about, setAbout] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [workPhotos, setWorkPhotos] = useState<string[]>([]);

  const [idImage, setIdImage] = useState<PickedId | null>(null);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const value = useMemo<KycState>(() => {
    const setTrade = (next: string) => {
      setTradeState(next);
      // keep only the skills that still exist for the new trade
      const allowed = skillsForTrade(next);
      setSkills((prev) => prev.filter((s) => allowed.includes(s)));
    };

    return {
      fullName,
      setFullName,
      phone,
      setPhone,
      email,
      setEmail,
      city,
      setCity,
      trade,
      setTrade,
      customTrade,
      setCustomTrade,
      experience,
      setExperience,
      availability,
      setAvailability,
      about,
      setAbout,
      skills,
      toggleSkill: (skill) =>
        setSkills((prev) =>
          prev.includes(skill)
            ? prev.filter((s) => s !== skill)
            : [...prev, skill],
        ),
      workPhotos,
      addWorkPhotos: (uris) =>
        setWorkPhotos((prev) =>
          [...prev, ...uris.filter((u) => !prev.includes(u))].slice(
            0,
            MAX_WORK_PHOTOS,
          ),
        ),
      removeWorkPhoto: (uri) =>
        setWorkPhotos((prev) => prev.filter((u) => u !== uri)),
      idImage,
      setIdImage,
      selfieUri,
      setSelfieUri,
      confirmed,
      setConfirmed,
      tradeLabel:
        trade === OTHER_TRADE ? customTrade.trim() || OTHER_TRADE : trade,
    };
  }, [
    fullName,
    phone,
    email,
    city,
    trade,
    customTrade,
    experience,
    availability,
    about,
    skills,
    workPhotos,
    idImage,
    selfieUri,
    confirmed,
  ]);

  return <KycContext.Provider value={value}>{children}</KycContext.Provider>;
};

export const useKyc = () => {
  const ctx = useContext(KycContext);
  if (!ctx) throw new Error("useKyc must be used inside <KycProvider>");
  return ctx;
};