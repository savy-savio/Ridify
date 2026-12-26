import type { Feather } from "@expo/vector-icons";
import type { Rental } from "./api/rental";

/** Money: 35000 -> "₦35,000" */
export const formatNaira = (n: number | string) => {
  const num = Number(String(n).replace(/,/g, ""));
  if (!Number.isFinite(num)) return "₦0";
  return `₦${String(Math.round(num)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
};

const UNIT: Record<string, string> = {
  hourly: "hour",
  daily: "day",
  weekly: "week",
  monthly: "month",
  yearly: "year",
};

/** "daily" -> "day" */
export const durationUnit = (d?: string) =>
  UNIT[(d ?? "").toLowerCase()] ?? d ?? "";

/** "₦35,000/day" */
export const priceLabel = (
  r: Pick<Rental, "rentalPrice" | "pricingDuration">,
) => `${formatNaira(r.rentalPrice)}/${durationUnit(r.pricingDuration)}`;

/** ISO date -> "1 Jan 2026" */
export const formatDate = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

/** ISO date -> "2026-01-01" (local day) */
export const toDateKey = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** Today as "YYYY-MM-DD" */
export const todayKey = () => toDateKey(new Date().toISOString());

/** "2026-01-31" -> "31-01-2026" (what people type and read) */
export const keyToDisplay = (key?: string) => {
  if (!key) return "";
  const [y, m, d] = key.split("-");
  return y && m && d ? `${d}-${m}-${y}` : key;
};

export type AvailabilityState = "available" | "upcoming" | "ended";

/** Is the listing open for renting right now? */
export const availabilityOf = (
  r: Pick<Rental, "availableFrom" | "availableUntil">,
): { state: AvailabilityState; label: string } => {
  const now = Date.now();
  const from = new Date(r.availableFrom).getTime();
  const until = new Date(r.availableUntil).getTime();
  if (Number.isFinite(until) && now > until)
    return { state: "ended", label: "Unavailable" };
  if (Number.isFinite(from) && now < from)
    return { state: "upcoming", label: `From ${formatDate(r.availableFrom)}` };
  return { state: "available", label: "Available" };
};

export interface CategoryInfo {
  id: string;
  label: string;
  icon: string; // a MaterialCommunityIcons name
}

/** The categories the server accepts (id is sent to the API) */
export const RENTAL_CATEGORIES: CategoryInfo[] = [
  { id: "Vehicles", label: "Vehicles", icon: "car-outline" },
  { id: "Electronics", label: "Electronics", icon: "camera-outline" },
  { id: "Tools", label: "Tools", icon: "tools" },
  { id: "Appliances", label: "Appliances", icon: "fridge-outline" },
  { id: "Furniture", label: "Furniture", icon: "sofa-outline" },
  { id: "SportsEquipment", label: "Sports", icon: "basketball" },
  { id: "Clothing", label: "Clothing", icon: "tshirt-crew-outline" },
  { id: "Books", label: "Books", icon: "book-open-variant" },
  { id: "Other", label: "Other", icon: "dots-grid" },
];

export const categoryLabel = (id?: string) => {
  const hit = RENTAL_CATEGORIES.find(
    (c) => c.id.toLowerCase() === (id ?? "").toLowerCase(),
  );
  if (hit) return id === "SportsEquipment" ? "Sports Equipment" : hit.label;
  return id ?? "";
};

/** The owner's user id, whether the server sent a plain id or a populated owner */
export const rentalOwnerIdOf = (
  r?: { rentalOwnerId?: unknown } | null,
): string => {
  const v = r?.rentalOwnerId;
  if (typeof v === "string") return v;
  if (v && typeof v === "object")
    return String((v as { _id?: string })._id ?? "");
  return "";
};

/** The owner's name, from whichever field the server filled in ("" when it sent none) */
export const rentalOwnerNameOf = (
  r?: {
    rentalOwnerId?: unknown;
    ownerName?: string;
    vendorName?: string;
  } | null,
): string => {
  const v = r?.rentalOwnerId;
  const populated =
    v && typeof v === "object"
      ? String((v as { fullName?: string }).fullName ?? "")
      : "";
  return (populated || r?.ownerName || r?.vendorName || "").trim();
};

/** The category names shown in the "List an item" dropdown */
export const CATEGORY_LABELS = RENTAL_CATEGORIES.map((c) =>
  c.id === "SportsEquipment" ? "Sports Equipment" : c.label,
);
export const categoryIdFromLabel = (label: string) =>
  RENTAL_CATEGORIES.find(
    (c) =>
      (c.id === "SportsEquipment" ? "Sports Equipment" : c.label) === label,
  )?.id ?? label;

/** Places for the location filter. "All locations" shows everything. */
export const ALL_LOCATIONS = "All locations";
export const LOCATIONS = [
  ALL_LOCATIONS,
  "Lekki",
  "Ikeja",
  "Victoria Island",
  "Ikoyi",
  "Yaba",
  "Surulere",
  "Ajah",
  "Maryland",
  "Ikorodu",
];

export type FeatherIcon = keyof typeof Feather.glyphMap;
