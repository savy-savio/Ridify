/**
 * Notification endpoints (all need login: the token is sent automatically).
 *
 *   GET   /api/v1/notification?page=1&limit=20   paginated list, newest first
 *   GET   /api/v1/notification/count             unread count (for the bell badge)
 *   PATCH /api/v1/notification/{notificationId}  marks one notification as read
 */
import { api } from "./http";

export interface AppNotification {
  _id: string;
  recipient: string;
  sender?: string;
  title: string;
  message: string;
  /** e.g. "job" */
  type: string;
  /** which kind of id `id` is, e.g. "jobId" */
  idType?: string;
  /** the id of the thing the notification is about (job, property...) */
  id?: string;
  /** only present once the server has it; missing means unread */
  isRead?: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  success: boolean;
  message: string;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: AppNotification[];
}

export interface UnreadCountResponse {
  success: boolean;
  message: string;
  count: number;
}

export interface MarkReadResponse {
  success: boolean;
  message: string;
  data: AppNotification;
}

export const NOTIFICATIONS_PAGE_SIZE = 20; // the server allows up to 50

export const notificationApi = {
  list: (page = 1, limit = NOTIFICATIONS_PAGE_SIZE) =>
    api.get<NotificationListResponse>("/api/v1/notification", {
      params: { page, limit },
    }),

  unreadCount: () => api.get<UnreadCountResponse>("/api/v1/notification/count"),

  // If your server expects PUT instead of PATCH, change api.patch to api.put
  markRead: (notificationId: string) =>
    api.patch<MarkReadResponse>(
      `/api/v1/notification/${encodeURIComponent(notificationId)}`,
    ),
};