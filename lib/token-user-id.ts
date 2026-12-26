/**
 * Reads the signed-in user's id from the access token (the server puts it in
 * the "id" field). Used when the saved profile does not have the id.
 */
export const userIdFromToken = (token?: string | null): string => {
  try {
    const part = token?.split(".")[1];
    if (!part) return "";
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    const id = claims?.id ?? claims?._id ?? claims?.userId;
    return typeof id === "string" ? id : "";
  } catch {
    return "";
  }
};