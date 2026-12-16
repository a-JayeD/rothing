import { LinkError } from "./follow";
import { resolveMapsLink } from "./maps-link";
import { findArea } from "./regions";
import type { LatLng, Place } from "./types";

/** Calls OpenStreetMap's geocoder. Only ever used for hints, so any failure just means "no hint". */
async function openStreetMap<T>(endpoint: "reverse" | "search", query: Record<string, string>): Promise<T | null> {
  const url = new URL(`https://nominatim.openstreetmap.org/${endpoint}`);
  url.search = new URLSearchParams({ format: "jsonv2", "accept-language": "bn,en", ...query }).toString();
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "travel-video-map/1.0" },
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

/** The village or neighbourhood name at a coordinate. */
async function nearbyName({ latitude, longitude }: LatLng): Promise<string | null> {
  const found = await openStreetMap<{ address?: Record<string, string> }>("reverse", {
    lat: String(latitude),
    lon: String(longitude),
    zoom: "16",
  });
  const address = found?.address ?? {};
  return address.village ?? address.hamlet ?? address.neighbourhood ?? address.suburb ?? address.town ?? null;
}

/** A rough position for a place name, good enough to open the correction map near it. */
async function roughPosition(placeQuery: string): Promise<LatLng | null> {
  const found = await openStreetMap<{ lat: string; lon: string }[]>("search", { q: placeQuery, countrycodes: "bd", limit: "1" });
  return found?.[0] ? { latitude: Number(found[0].lat), longitude: Number(found[0].lon) } : null;
}

/** Fills in the administrative area and a readable name for a coordinate. */
export async function describePin(pin: LatLng, name: string | null): Promise<Place> {
  const area = await findArea(pin.latitude, pin.longitude);
  if (!area) throw new LinkError("This position is outside Bangladesh.");
  return {
    latitude: Math.round(pin.latitude * 1e6) / 1e6,
    longitude: Math.round(pin.longitude * 1e6) / 1e6,
    location_name: name ?? (await nearbyName(pin)) ?? `${area.bn}, ${area.districtBn}`,
    division: area.division,
    district: area.district,
    upazila: area.name,
  };
}

export type PlaceResult =
  | { ok: true; place: Place }
  /** `guess` is where to open the correction map, never something to save without confirmation. */
  | { ok: false; reason: string; guess: LatLng | null };

export async function placeFromMapsLink(mapsUrl: string): Promise<PlaceResult> {
  let guess: LatLng | null = null;
  try {
    const pin = await resolveMapsLink(mapsUrl);
    guess = { latitude: pin.latitude, longitude: pin.longitude };
    if (!pin.exact) {
      return { ok: false, reason: "This link shows an area but not an exact pin. Please confirm the spot on the map.", guess };
    }
    return { ok: true, place: await describePin(pin, pin.name) };
  } catch (error) {
    if (error instanceof LinkError) {
      guess ??= error.placeQuery ? await roughPosition(error.placeQuery) : null;
      return { ok: false, reason: error.message, guess };
    }
    throw error;
  }
}

export const defaultTitle = (place: Pick<Place, "location_name"> | null) =>
  place ? `${place.location_name} — ভ্রমণ ভিডিও` : "শিরোনামহীন ভিডিও";
