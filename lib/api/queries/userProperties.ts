import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import { userPropertyApi } from "../userProperties";
import type { PropertyCategory } from "../types";

export const userDashboardKey = ["user", "dashboard"] as const;
export const propertiesByCategoryKey = (category: string, limit: number) =>
  ["user", "propertiesByCategory", category, limit] as const;
export const propertySearchKey = (term: string, category: string, limit: number) =>
  ["user", "propertySearch", term, category, limit] as const;

/** Homes shown on the home screen (GET /api/v1/user/dashboard) */
export const useUserDashboard = (enabled = true) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: userDashboardKey,
    queryFn: userPropertyApi.getDashboard,
    enabled: hasToken && enabled,
  });
};

/**
 * Properties in one category, loaded a page at a time.
 * Use data.pages for the rows, fetchNextPage() / hasNextPage for "load more".
 * Pass undefined to skip loading.
 */
export const usePropertiesByCategory = (
  category?: PropertyCategory,
  limit = 20,
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: propertiesByCategoryKey(category ?? "", limit),
    queryFn: ({ pageParam }) =>
      userPropertyApi.getByCategory({
        category: category as PropertyCategory,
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
 * Search by city, state or property name, a page at a time.
 * Pass a category to search only inside it (getByCategoryAndLocation).
 * Pass an empty string (or fewer than 2 letters) to skip loading.
 */
export const useSearchProperties = (
  term: string,
  category?: PropertyCategory,
  limit = 20,
) => {
  const hasToken = useAuthStore((s) => !!s.token);
  const clean = term.trim();
  return useInfiniteQuery({
    queryKey: propertySearchKey(clean.toLowerCase(), category ?? "", limit),
    queryFn: ({ pageParam }) =>
      category
        ? userPropertyApi.searchByCategoryAndLocation({
            term: clean,
            category,
            page: pageParam,
            limit,
          })
        : userPropertyApi.searchByLocation({ term: clean, page: pageParam, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken && clean.length >= 2,
  });
};