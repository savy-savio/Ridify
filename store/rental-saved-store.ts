import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Rental } from "../lib/api/rental";
import { asyncStateStorage } from "./storage";

/**
 * Rentals the user hearted. The rental API has no "saved" endpoint, so these
 * are kept on this phone (per signed-in user), with enough details to show a card.
 */
export interface SavedRental {
  id: string;
  itemName: string;
  category: string;
  location: string;
  rentalPrice: number;
  pricingDuration: string;
  photo?: string;
  availableFrom: string;
  availableUntil: string;
  savedAt: number;
}

interface State {
  byUser: Record<string, Record<string, SavedRental>>;
  toggle: (userId: string, rental: Rental) => void;
  remove: (userId: string, rentalId: string) => void;
}

export const useRentalSaved = create<State>()(
  persist(
    (set) => ({
      byUser: {},
      toggle: (userId, r) =>
        set((s) => {
          const mine = { ...(s.byUser[userId ?? ""] ?? {}) };
          if (mine[r._id]) delete mine[r._id];
          else
            mine[r._id] = {
              id: r._id,
              itemName: r.itemName,
              category: r.category,
              location: r.location,
              rentalPrice: r.rentalPrice,
              pricingDuration: r.pricingDuration,
              photo: r.itemPhotos?.[0],
              availableFrom: r.availableFrom,
              availableUntil: r.availableUntil,
              savedAt: Date.now(),
            };
          return { byUser: { ...s.byUser, [userId ?? ""]: mine } };
        }),
      remove: (userId, rentalId) =>
        set((s) => {
          const mine = { ...(s.byUser[userId ?? ""] ?? {}) };
          delete mine[rentalId];
          return { byUser: { ...s.byUser, [userId ?? ""]: mine } };
        }),
    }),
    {
      name: "ridify.savedRentals",
      storage: createJSONStorage(() => asyncStateStorage),
      partialize: (s) => ({ byUser: s.byUser }),
    },
  ),
);

const NONE: Record<string, SavedRental> = {};

/** My hearted rentals, newest first, plus a quick "is this one saved?" check */
export const useMySavedRentals = (userId: string) => {
  const map = useRentalSaved((s) => s.byUser[userId ?? ""]) ?? NONE;
  const list = Object.values(map).sort((a, b) => b.savedAt - a.savedAt);
  return { list, has: (id: string) => !!map[id] };
};
