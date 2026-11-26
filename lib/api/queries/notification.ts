import {
  InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useAuthStore } from "../../../store/auth-store";
import {
  AppNotification,
  NOTIFICATIONS_PAGE_SIZE,
  NotificationListResponse,
  notificationApi,
  UnreadCountResponse,
} from "../notification";

export const notificationKeys = {
  all: ["notifications"] as const,
  list: ["notifications", "list"] as const,
  count: ["notifications", "count"] as const,
};

/** The notification list, loaded one page at a time (call fetchNextPage for more) */
export const useNotifications = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useInfiniteQuery({
    queryKey: notificationKeys.list,
    queryFn: ({ pageParam }) =>
      notificationApi.list(pageParam, NOTIFICATIONS_PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: hasToken,
  });
};

/** How many notifications are unread (refreshes every minute while the screen is open) */
export const useUnreadNotificationCount = () => {
  const hasToken = useAuthStore((s) => !!s.token);
  return useQuery({
    queryKey: notificationKeys.count,
    queryFn: async () => (await notificationApi.unreadCount()).count ?? 0,
    enabled: hasToken,
    refetchInterval: 60 * 1000,
  });
};

/** Mark one notification as read. The list and badge update straight away. */
export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) => notificationApi.markRead(notificationId),
    onMutate: async (notificationId) => {
      await qc.cancelQueries({ queryKey: notificationKeys.all });
      const prevList = qc.getQueryData<InfiniteData<NotificationListResponse>>(
        notificationKeys.list,
      );
      const prevCount = qc.getQueryData<number>(notificationKeys.count);

      const wasUnread = prevList?.pages.some((p) =>
        p.data.some((n) => n._id === notificationId && !n.isRead),
      );

      qc.setQueryData<InfiniteData<NotificationListResponse>>(
        notificationKeys.list,
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((p) => ({
              ...p,
              data: p.data.map((n) =>
                n._id === notificationId ? { ...n, isRead: true } : n,
              ),
            })),
          },
      );
      if (wasUnread && typeof prevCount === "number") {
        qc.setQueryData<number>(notificationKeys.count, Math.max(0, prevCount - 1));
      }
      return { prevList, prevCount };
    },
    onError: (_e, _id, ctx) => {
      // the server said no: put things back
      if (ctx?.prevList) qc.setQueryData(notificationKeys.list, ctx.prevList);
      if (typeof ctx?.prevCount === "number")
        qc.setQueryData(notificationKeys.count, ctx.prevCount);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: notificationKeys.count });
    },
  });
};

/** All loaded notifications as one flat list */
export const flattenNotifications = (
  data?: InfiniteData<NotificationListResponse>,
): AppNotification[] => data?.pages.flatMap((p) => p.data ?? []) ?? [];

export type { UnreadCountResponse };