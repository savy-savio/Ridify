const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

const AWAKE_FOR_MS = 10 * 60 * 1000; // once awake, don't check again for 10 minutes
const MAX_WAIT_MS = 75 * 1000; // give up waiting after 75 seconds
const RETRY_MS = 2000;
const TRY_TIMEOUT_MS = 10 * 1000;

let awakeAt = 0;
let pending: Promise<void> | null = null;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One check: has the server answered with its own reply, rather than Render's
 * "Service waking up" page (an HTML page that mentions Render)?
 */
const isAwake = async (): Promise<boolean> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TRY_TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/api/v1/user/me`, { signal: controller.signal });
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("text/html")) return true;
    const body = (await res.text()).toLowerCase();
    return !body.includes("render");
  } catch (e) {
    // a timeout means the server is still starting; any other failure
    // (like no internet) is not something waiting will fix
    return (e as { name?: string })?.name !== "AbortError";
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Resolves once the server is awake. Render's free plan puts a service to sleep
 * when it is idle and the first request then waits up to a minute. Waiting here,
 * inside the app, means the person never sees Render's page: the browser only
 * opens once the server can answer, and goes straight to Google.
 */
export const waitForServer = (): Promise<void> => {
  if (!BASE_URL) return Promise.resolve();
  if (Date.now() - awakeAt < AWAKE_FOR_MS) return Promise.resolve();
  if (!pending) {
    pending = (async () => {
      const end = Date.now() + MAX_WAIT_MS;
      while (Date.now() < end) {
        if (await isAwake()) {
          awakeAt = Date.now();
          return;
        }
        await sleep(RETRY_MS);
      }
    })().finally(() => {
      pending = null;
    });
  }
  return pending;
};

/** Starts waking the server in the background (call when the sign-in screens open) */
export const warmUpServer = () => {
  void waitForServer();
};