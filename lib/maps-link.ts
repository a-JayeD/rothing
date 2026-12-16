import { follow, LinkError, parseLink } from "./follow";
import type { LatLng } from "./types";

export type MapsPin = LatLng & {
  /** Name Google Maps shows for the place, when the link carries one. */
  name: string | null;
  /** False when the link only told us where the map was centred, not where the pin is. */
  exact: boolean;
};

const GOOGLE_HOST = /^(?:(?:www|maps|consent)\.)?google\.(?:com|com\.bd|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;

export function isMapsHost(host: string): boolean {
  return host === "maps.app.goo.gl" || host === "goo.gl" || host === "g.co" || GOOGLE_HOST.test(host);
}

const PAIR = String.raw`(-?\d{1,2}(?:\.\d+)?)\s*,\s*\+?(-?\d{1,3}(?:\.\d+)?)`;

function toPin(lat: string, lng: string, name: string | null, exact = true): MapsPin | null {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 || (latitude === 0 && longitude === 0)) return null;
  return { latitude, longitude, name, exact };
}

const decode = (text: string) => {
  try {
    return decodeURIComponent(text.replace(/\+/g, " "));
  } catch {
    return text;
  }
};

/** True for "24.10,90.60" and for "24°06'08.7"N 90°42'19.3"E": a position, not a name. */
const looksLikeCoordinates = (text: string) => new RegExp(`^${PAIR}$`).test(text) || /\d+°/.test(text);

/**
 * Reads the pin out of a full Google Maps URL.
 *
 * `!3d<lat>!4d<lng>` is the pin itself. `@<lat>,<lng>` is only the centre of the visitor's
 * screen and can be more than a kilometre away, so it is reported as not exact.
 */
export function parseMapsUrl(url: URL): MapsPin | null {
  const path = decode(url.pathname);
  // A route has several points and no single filming location.
  if (/\/maps\/dir\//.test(url.pathname)) return null;

  const placeName = url.pathname.match(/\/maps\/place\/([^/@]+)/)?.[1];
  const label = placeName ? decode(placeName).trim() : null;
  const name = label && !looksLikeCoordinates(label) ? label : null;

  const pins = [...url.href.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  const last = pins.at(-1);
  if (last) return toPin(last[1], last[2], name);

  const inPath = path.match(new RegExp(`/maps/(?:search|place)/${PAIR}`));
  if (inPath) return toPin(inPath[1], inPath[2], null);

  for (const key of ["q", "query", "ll", "daddr", "destination"]) {
    const value = url.searchParams.get(key)?.replace(/^loc:/, "").trim();
    const match = value?.match(new RegExp(`^${PAIR}`));
    if (match) return toPin(match[1], match[2], null);
  }

  const centre = path.match(new RegExp(`@${PAIR}`));
  if (centre) return toPin(centre[1], centre[2], name, false);
  return null;
}

/** Turns any Google Maps link, including short ones, into a pin. Throws LinkError with a readable reason. */
export async function resolveMapsLink(input: string): Promise<MapsPin> {
  const start = parseLink(input, isMapsHost, "This is not a Google Maps link.");
  const unwrap = (url: URL) => {
    // European servers are sent to a consent page first; the real address is in `continue`.
    const inner = url.hostname.startsWith("consent.") ? url.searchParams.get("continue") : null;
    return inner ? parseLink(inner, isMapsHost, "This is not a Google Maps link.") : url;
  };
  let result;
  try {
    result = await follow(start, isMapsHost, (url) => parseMapsUrl(unwrap(url)) !== null);
  } catch (error) {
    if (error instanceof LinkError) throw error;
    throw new LinkError("Google Maps did not respond. Try again in a moment.");
  }
  const pin = parseMapsUrl(unwrap(result.url));
  if (pin) return pin;
  if (result.response?.status === 404) throw new LinkError("Google Maps says this link does not exist.");
  // Links shared from a phone sometimes hold only a place name. Google's page for them reports a
  // default position in Dhaka, so reading coordinates from the page would save a wrong location.
  const query = unwrap(result.url).searchParams.get("q");
  throw new LinkError("This link does not contain an exact map position.", query);
}
