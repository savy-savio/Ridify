/**
 * Runs for every link that opens the app, before the router looks for a screen.
 *
 * After Google sign-in the server sends the browser to ridify://google-auth?token=...
 * That link has no path, so the router cannot match it to a screen and shows
 * "Unmatched Route". Point it at the google-auth screen instead.
 * (The sign-in code reads the token from the link itself.)
 */
export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  if (path.includes("google-auth")) return "/google-auth";
  return path;
}