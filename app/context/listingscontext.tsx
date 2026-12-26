import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export type ListingStatus =
  | "open"
  | "paused"
  | "filled"
  | "closed"
  | "archived";

export interface ListingPoster {
  name: string;
  role: "Artisan" | "Agent" | "Employer";
  verified: boolean;
  rating?: number;
}

export interface Listing {
  id: string;
  title: string;
  category: string;
  listingType: "vacancy" | "service";
  engagement: string;
  description: string;
  area: string;
  city: string;
  rate: string; // digits only, e.g. "67500"
  rateUnit: string; // e.g. "/job"
  included: string[];
  photos: string[];
  clientName: string;
  poster: ListingPoster;
  status: ListingStatus;
  applicants: number;
  createdAt: number;
  /** true for jobs loaded from the server (they can't be edited here yet) */
  fromServer?: boolean;
}

export type NewListingInput = Omit<
  Listing,
  "id" | "status" | "applicants" | "createdAt"
>;

// TODO: replace with the logged-in user from your auth/profile data
export const CURRENT_USER = { name: "You", verified: false };

const STORAGE_KEY = "ridify.listings.v1";

interface ListingsContextValue {
  listings: Listing[];
  loaded: boolean;
  addListing: (input: NewListingInput) => Listing;
  updateListingStatus: (id: string, status: ListingStatus) => void;
  updateListing: (id: string, patch: Partial<NewListingInput>) => void;
  getListing: (id?: string) => Listing | undefined;
  /** Removes every listing (used when the account is deleted) */
  clearListings: () => void;
}

const ListingsContext = createContext<ListingsContextValue>({
  listings: [],
  loaded: false,
  addListing: () => {
    throw new Error("ListingsProvider is missing");
  },
  updateListingStatus: () => {},
  updateListing: () => {},
  getListing: () => undefined,
  clearListings: () => {},
});

const ListingsProvider = ({ children }: { children: ReactNode }) => {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Load saved listings once on app start
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (active && raw) {
          try {
            setListings(JSON.parse(raw));
          } catch {
            // ignore corrupted data
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Save whenever listings change
  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(listings)).catch(() => {});
  }, [listings, loaded]);

  const addListing = useCallback((input: NewListingInput) => {
    const listing: Listing = {
      ...input,
      id: `${Date.now()}`,
      status: "open",
      applicants: 0,
      createdAt: Date.now(),
    };
    setListings((prev) => [listing, ...prev]);
    return listing;
  }, []);

  const updateListingStatus = useCallback(
    (id: string, status: ListingStatus) => {
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status } : l)),
      );
    },
    [],
  );

  const updateListing = useCallback(
    (id: string, patch: Partial<NewListingInput>) => {
      setListings((prev) =>
        prev.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      );
    },
    [],
  );

  const getListing = useCallback(
    (id?: string) => listings.find((l) => l.id === id),
    [listings],
  );

  const clearListings = useCallback(() => setListings([]), []);

  return (
    <ListingsContext.Provider
      value={{
        listings,
        loaded,
        addListing,
        updateListingStatus,
        updateListing,
        getListing,
        clearListings,
      }}
    >
      {children}
    </ListingsContext.Provider>
  );
};

export const useListings = () => useContext(ListingsContext);

export default ListingsProvider;
