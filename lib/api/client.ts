/**
 * Shared error type and session hook.
 *
 * The app no longer talks to any server: everything under lib/api now runs on
 * the device (see local-db.ts). This file keeps the ApiError type and
 * getErrorMessage helper so screens can keep showing friendly messages.
 */

export type ApiErrorKind = "http" | "network" | "timeout";

export class ApiError extends Error {
  status: number;
  kind: ApiErrorKind;
  data?: unknown;

  constructor(
    message: string,
    status = 0,
    kind: ApiErrorKind = "http",
    data?: unknown,
  ) {
    super(message);
    Object.setPrototypeOf(this, ApiError.prototype);
    this.name = "ApiError";
    this.status = status;
    this.kind = kind;
    this.data = data;
  }
}

export const isApiError = (error: unknown): error is ApiError =>
  error instanceof ApiError;

export const getErrorMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again.",
) => (error instanceof Error && error.message ? error.message : fallback);

// ---------- session ----------

let tokenGetter: () => string | null = () => null;

/** Lets the local data layer read the saved session without importing the auth store. */
export const setTokenGetter = (getter: () => string | null) => {
  tokenGetter = getter;
};

export const getToken = () => tokenGetter();

/** Small pause so screens still show their loading state briefly. */
export const pause = (ms = 250) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
