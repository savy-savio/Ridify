/**
 * Picks one usable image link out of whatever the server sent:
 * a link, a list of links, or even a list inside a list.
 * Returns undefined when there is nothing usable, so the screen can show a placeholder.
 */
export const firstImage = (value: unknown): string | undefined => {
  if (typeof value === "string") {
    const v = value.trim();
    return v.length > 0 ? v : undefined;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstImage(item);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === "object") {
    // e.g. { url: "https://..." } or { secure_url: "https://..." }
    const o = value as Record<string, unknown>;
    return firstImage(o.secure_url ?? o.url ?? o.uri);
  }
  return undefined;
};

/** Every usable image link in whatever the server sent (flattens lists inside lists) */
export const allImages = (value: unknown): string[] => {
  if (typeof value === "string") return value.trim() ? [value.trim()] : [];
  if (Array.isArray(value)) return value.flatMap(allImages);
  const one = firstImage(value);
  return one ? [one] : [];
};

/** Every usable video link in whatever the server sent (a list, or a list inside a list) */
export const allVideos = allImages;

/**
 * Phones play .mp4 everywhere, but .webm often fails (iPhone).
 * Cloudinary can serve the same video as mp4 just by changing the file ending.
 */
export const playableVideo = (url: string) =>
  url.includes("res.cloudinary.com") && url.includes("/video/upload/")
    ? url.replace(/\.(webm|mov|mkv|avi|3gp|ogv)(\?.*)?$/i, ".mp4$2")
    : url;


const IMAGE_EXT = /\.(jpe?g|png|gif|webp|avif|heic|bmp)(\?.*)?$/i;
const VIDEO_EXT = /\.(mp4|m4v|webm|mov|mkv|avi|3gp|ogv)(\?.*)?$/i;
// fields that hold other people's details (their profile photo is not a property photo)
const SKIP_KEYS = new Set(["landLordId", "landLordKycId", "inspectorId", "deletedBy", "owner", "landlord"]);

/**
 * Last-resort search: walks through the whole property record and collects every
 * photo and video link it can find, whatever the field is called and however the
 * links are wrapped (lists inside lists, objects, or text that holds a list).
 */
export const mediaFromRecord = (record: unknown): { images: string[]; videos: string[] } => {
  const images: string[] = [];
  const videos: string[] = [];
  const seen = new Set<string>();

  const visit = (value: unknown, depth: number) => {
    if (value == null || depth > 6) return;
    if (typeof value === "string") {
      const s = value.trim();
      if (/^https?:\/\//i.test(s)) {
        if (seen.has(s)) return;
        seen.add(s);
        if (s.includes("/video/upload/") || VIDEO_EXT.test(s)) videos.push(s);
        else if (s.includes("/image/upload/") || IMAGE_EXT.test(s)) images.push(s);
      } else if ((s.startsWith("[") || s.startsWith("{")) && s.length < 20000) {
        try {
          visit(JSON.parse(s), depth + 1);
        } catch {
          /* not JSON, ignore */
        }
      }
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v) => visit(v, depth + 1));
      return;
    }
    if (typeof value === "object") {
      Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
        if (!SKIP_KEYS.has(k)) visit(v, depth + 1);
      });
    }
  };

  visit(record, 0);
  return { images, videos };
};