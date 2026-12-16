const TIMEOUT_MS = 12_000;

/** A problem with a pasted link, worded for the admin. */
export class LinkError extends Error {
  /** Place name found in a link that has no position, used to open the correction map nearby. */
  constructor(message: string, readonly placeQuery: string | null = null) {
    super(message);
  }
}

/** Parses a pasted link, accepting only https/http URLs on a host we expect. */
export function parseLink(input: string, isAllowedHost: (host: string) => boolean, message: string): URL {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new LinkError(message);
  }
  if (!/^https?:$/.test(url.protocol) || url.port || url.username || !isAllowedHost(url.hostname.toLowerCase())) {
    throw new LinkError(message);
  }
  url.protocol = "https:";
  return url;
}

/**
 * Follows redirects one hop at a time so every hop can be checked against the host list.
 * `isDone` stops early, before a page is downloaded that we do not need.
 */
export async function follow(
  start: URL,
  isAllowedHost: (host: string) => boolean,
  isDone: (url: URL) => boolean,
): Promise<{ url: URL; response: Response | null }> {
  let url = start;
  for (let hop = 0; hop < 6; hop++) {
    if (isDone(url)) return { url, response: null };
    const response = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    const next = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !next) return { url, response };
    const target = new URL(next, url);
    if (target.protocol !== "https:" || !isAllowedHost(target.hostname.toLowerCase())) {
      throw new LinkError("The link redirects to an unexpected website.");
    }
    url = target;
  }
  throw new LinkError("The link redirects too many times.");
}
