import { useInfiniteQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { userArtisanApi } from "../userArtisans";
import type { ArtisanCategory } from "../types";

export const artisanSearchKey = (term: string, limit: number) =>
  ["user", "artisanSearch", term, limit] as const;
export const artisansByCategoryKey = (category: string, limit: number) =>
  ["user", "artisansByCategory", category, limit] as const;

/**
 * Artisans in one category, loaded a page at a time.
 * Use data.pages for the rows, fetchNextPage() / hasNextPage for "load more".
 * Pass undefined to skip loading.
 */
export const useArtisansByCategory = (
  category?: ArtisanCategory,
  limit = 20,
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: artisansByCategoryKey(category ?? "", limit),
    queryFn: ({ pageParam }) =>
      userArtisanApi.getByCategory({
        category: category as ArtisanCategory,
        page: pageParam,
        limit,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && !!category,
  });
};

/**
 * Search artisans by city or state, a page at a time (every category).
 * Pass an empty string (or fewer than 2 letters) to skip loading.
 */
export const useSearchArtisans = (term: string, limit = 20) => {
  const hasToken = useAuthStore((s) => !!s.token);
  const clean = term.trim();
  return useInfiniteQuery({
    queryKey: artisanSearchKey(clean.toLowerCase(), limit),
    queryFn: ({ pageParam }) =>
      userArtisanApi.searchByLocation({ term: clean, page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && clean.length >= 2,
  });
};