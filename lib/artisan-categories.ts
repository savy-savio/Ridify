import type { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import type { ArtisanCategory } from "./api/types";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export interface ArtisanCategoryItem {
  /** used in the route: /jobs/category/{id} */
  id: string;
  label: string;
  /** the value the server expects in categoryForJob */
  api: ArtisanCategory;
  icon: IconName;
  color: string;
}

// Browse-by-category tiles. "api" must match the server's categoryForJob list exactly.
export const ARTISAN_CATEGORIES: ArtisanCategoryItem[] = [
  { id: "electrical", label: "Electrical", api: "Electrician", icon: "flash", color: "#FBBF24" },
  { id: "plumbing", label: "Plumbing", api: "Plumber", icon: "pipe-wrench", color: "#60A5FA" },
  { id: "painting", label: "Painting", api: "Painter", icon: "format-paint", color: "#F472B6" },
  { id: "hvac", label: "HVAC", api: "HVAC", icon: "air-conditioner", color: "#22D3EE" },
  { id: "carpentry", label: "Carpentry", api: "Carpenter", icon: "hammer", color: "#FB923C" },
  { id: "cleaning", label: "Cleaning", api: "cleaner", icon: "broom", color: "#34D399" },
  { id: "culinary", label: "Culinary", api: "Curlinary", icon: "chef-hat", color: "#F87171" },
  { id: "security", label: "Security", api: "Security", icon: "shield-check", color: "#A78BFA" },
  { id: "welding", label: "Welding", api: "welder", icon: "fire", color: "#F59E0B" },
  { id: "mechanic", label: "Mechanic", api: "mechanic", icon: "car-wrench", color: "#94A3B8" },
  { id: "tailoring", label: "Tailoring", api: "tailor/fashionDesigner", icon: "needle", color: "#E879F9" },
  { id: "other", label: "Other", api: "otherSkilledWork", icon: "hammer-wrench", color: "#2DD4BF" },
];

export const findArtisanCategory = (id?: string) =>
  ARTISAN_CATEGORIES.find((c) => c.id === id);