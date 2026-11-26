import { ApiError, getToken } from "./client";

const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type Params = Record<string, string | number | boolean | null | undefined>;

export interface RequestOptions {
  method?: Method;
  /** JSON object, or a FormData for file uploads */
  body?: unknown;
  params?: Params;
  signal?: AbortSignal;
  /** Set to false for public endpoints such as login, register, refresh */
  auth?: boolean;
  headers?: Record<string, string>;
}

// Called when the login can no longer be saved (refresh failed)
let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

// Asks the auth store for a new access token. Returns it, or null if it failed.
let refreshHandler: (() => Promise<string | null>) | null = null;
export const setRefreshHandler = (handler: () => Promise<string | null>) => {
  refreshHandler = handler;
};

// If many requests fail at once, only one refresh runs
let refreshing: Promise<string | null> | null = null;
const refreshOnce = () => {
  if (!refreshHandler) return Promise.resolve(null);
  if (!refreshing) {
    refreshing = refreshHandler()
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

const buildUrl = (path: string, params?: Params) => {
  const url = `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!params) return url;
  const query = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return query ? `${url}?${query}` : url;
};

const messageFrom = (data: unknown, fallback: string) => {
  if (data && typeof data === "object") {
    const d = data as Record<string, unknown>;
    if (typeof d.message === "string" && d.message) return d.message;
    if (typeof d.error === "string" && d.error) return d.error;
  }
  return fallback;
};

export async function request<T = unknown>(
  path: string,
  options: RequestOptions = {},
  _retried = false,
): Promise<T> {
  const { method = "GET", body, params, signal, auth = true, headers } = options;

  if (!BASE_URL) {
    throw new ApiError(
      "The API address is not set. Add EXPO_PUBLIC_API_URL to your .env file.",
      0,
      "network",
    );
  }

  const token = auth ? getToken() : null;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  try {
    const res = await fetch(buildUrl(path, params), {
      method,
      signal,
      credentials: "include", // lets the refresh-token cookie travel (if your server uses one)
      headers: {
        Accept: "application/json",
        // for FormData, fetch sets the multipart Content-Type itself
        ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : isForm
            ? (body as FormData)
            : JSON.stringify(body),
    });

    const text = await res.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }

    if (!res.ok) {
      if (res.status === 401 && token) {
        // access token expired: get a new one and try the same request once more
        if (!_retried) {
          const fresh = await refreshOnce();
          if (fresh) return request<T>(path, options, true);
        }
        onUnauthorized?.();
      }
      throw new ApiError(
        messageFrom(data, "Something went wrong. Please try again."),
        res.status,
        "http",
        data,
      );
    }
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (signal?.aborted) throw e;
    throw new ApiError(
      "We could not reach the server. Check your connection and try again.",
      0,
      "network",
    );
  }
}

export const api = {
  get: <T = unknown>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),
  post: <T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "POST", body }),
  put: <T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PUT", body }),
  patch: <T = unknown>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  delete: <T = unknown>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "DELETE" }),
};