import { follow, parseLink } from "./follow";

export function isFacebookHost(host: string): boolean {
  return host === "fb.watch" || host === "fb.com" || host === "facebook.com" || /^(?:www|m|web|mbasic)\.facebook\.com$/.test(host);
}

/** The address the official Facebook player accepts, or null if this URL does not name a video. */
export function canonicalVideoUrl(url: URL): string | null {
  // Logged-out visitors are sometimes sent to a login page that remembers the target.
  if (/^\/login/.test(url.pathname)) {
    const next = url.searchParams.get("next");
    return next && URL.canParse(next) && isFacebookHost(new URL(next).hostname) ? canonicalVideoUrl(new URL(next)) : null;
  }
  const id =
    url.pathname.match(/\/reels?\/(\d{6,})/)?.[1] ??
    url.pathname.match(/\/videos\/(?:[^/]+\/)*(\d{6,})/)?.[1] ??
    (/^\/(?:watch|video\.php)/.test(url.pathname) ? url.searchParams.get("v")?.match(/^\d{6,}$/)?.[0] : undefined);
  return id ? `https://www.facebook.com/reel/${id}/` : null;
}

export type FacebookVideo = { embedUrl: string | null; title: string | null; coverUrl: string | null };

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
const unescapeHtml = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, named) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (ENTITIES[named] ?? all),
  );

/**
 * RoThing captions look like
 *   "আড়াল বাজারের গ্রামীণ পরিবেশ | কাপাসিয়া, গাজীপুর | বাংলাদেশ কত সুন্দর | RoThing"
 * Only the first part is the title; the rest repeats the place and the tagline.
 */
export function titleFromCaption(caption: string): string | null {
  const first = caption.split("\n")[0].split("|")[0].trim();
  const title = first.split(/\s{2,}/)[0].trim();
  return title ? title.slice(0, 160) : null;
}

/** Reads the public link-preview tags (the same ones chat apps use to show a card). */
export function readPreview(html: string): { title: string | null; coverUrl: string | null } {
  const tag = (name: string) => {
    const value = html.match(new RegExp(`<meta property="og:${name}" content="([^"]*)"`))?.[1];
    return value ? unescapeHtml(value) : null;
  };
  if (tag("type")?.startsWith("video") !== true) return { title: null, coverUrl: null };
  const caption = tag("description");
  return { title: caption ? titleFromCaption(caption) : null, coverUrl: tag("image") };
}

/**
 * Works out the player URL, title and cover for a Facebook link.
 * Only the link itself has to be valid: a missing title or cover is normal and never an error.
 */
export async function resolveFacebookVideo(input: string): Promise<FacebookVideo> {
  const start = parseLink(input, isFacebookHost, "This is not a Facebook video link.");
  let embedUrl = canonicalVideoUrl(start);
  try {
    const { url, response } = await follow(start, isFacebookHost, () => false);
    embedUrl = canonicalVideoUrl(url) ?? embedUrl;
    const html = response?.ok ? await response.text() : "";
    const { title, coverUrl } = readPreview(html);
    return { embedUrl, title, coverUrl };
  } catch {
    return { embedUrl, title: null, coverUrl: null };
  }
}

/** Downloads a cover so it can be stored; Facebook's own image addresses expire after a while. */
export async function downloadCover(coverUrl: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  try {
    const url = new URL(coverUrl);
    if (url.protocol !== "https:" || !/\.(?:fbcdn\.net|facebook\.com)$/.test(url.hostname)) return null;
    const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12_000) });
    const type = response.headers.get("content-type")?.split(";")[0] ?? "";
    if (!response.ok || !/^image\/(?:jpeg|png|webp)$/.test(type)) return null;
    const bytes = await response.arrayBuffer();
    return bytes.byteLength > 0 && bytes.byteLength < 8_000_000 ? { bytes, type } : null;
  } catch {
    return null;
  }
}
