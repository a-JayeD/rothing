import type { Bounds, District, Upazila } from "./regions";
import type { Video } from "./types";

/** What the browser needs to know about a video; nothing else is sent. */
export type PublicVideo = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  embedUrl: string | null;
  cover: string | null;
  filmedAt: string | null;
  place: string;
  locationId: string;
  district: string;
  upazila: string;
};

/** One pin on the map. Holds every video filmed at, or within a short walk of, the same spot. */
export type MapLocation = {
  id: string;
  name: string;
  lng: number;
  lat: number;
  district: string;
  upazila: string;
  videoIds: string[];
};

export type Region = {
  code: string;
  name: string;
  parent: string | null;
  center: [number, number];
  bounds: Bounds;
  videos: number;
  locations: number;
};

export type Explore = {
  videos: PublicVideo[];
  locations: MapLocation[];
  districts: Region[];
  upazilas: Region[];
};

/** Pins closer than this would cover each other even when zoomed right in. */
const SAME_SPOT_METRES = 150;

function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const x = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  const y = (a.lat - b.lat) * 110_600;
  return Math.hypot(x, y);
}

type Placed = Video & { latitude: number; longitude: number; district: string; upazila: string };
const isPlaced = (video: Video): video is Placed =>
  video.latitude !== null && video.longitude !== null && video.district !== null && video.upazila !== null;

/** Groups published videos into pins and counts them per area. All totals on the site come from here. */
export function buildExplore(rows: Video[], regions: { districts: District[]; upazilas: Upazila[] }): Explore {
  const districtByName = new Map(regions.districts.map((d) => [d.name, d]));
  const upazilaByName = new Map(regions.upazilas.map((u) => [`${u.district}/${u.name}`, u]));
  const locations: MapLocation[] = [];
  const videos: PublicVideo[] = [];

  for (const row of rows.filter(isPlaced)) {
    const district = districtByName.get(row.district);
    const upazila = upazilaByName.get(`${row.district}/${row.upazila}`);
    if (!district || !upazila) continue;

    const point = { lat: row.latitude, lng: row.longitude };
    let location = locations.find((spot) => spot.upazila === upazila.code && metresBetween(spot, point) <= SAME_SPOT_METRES);
    if (!location) {
      location = { id: row.id, name: row.location_name ?? upazila.bn, ...point, district: district.code, upazila: upazila.code, videoIds: [] };
      locations.push(location);
    }
    location.videoIds.push(row.id);
    videos.push({
      id: row.id,
      title: row.title,
      description: row.description,
      url: row.video_url,
      embedUrl: row.embed_url,
      cover: row.thumbnail_url,
      filmedAt: row.filmed_at,
      place: row.location_name ?? location.name,
      locationId: location.id,
      district: district.code,
      upazila: upazila.code,
    });
  }

  const summarise = (list: (District | Upazila)[], key: "district" | "upazila"): Region[] =>
    list
      .map((area) => ({
        code: area.code,
        name: area.bn,
        parent: "district" in area ? (districtByName.get(area.district)?.code ?? null) : null,
        center: area.center,
        bounds: area.bounds,
        videos: videos.filter((video) => video[key] === area.code).length,
        locations: locations.filter((spot) => spot[key] === area.code).length,
      }))
      .filter((area) => area.videos > 0)
      .sort((a, b) => b.videos - a.videos);

  return {
    videos,
    locations,
    districts: summarise(regions.districts, "district"),
    upazilas: summarise(regions.upazilas, "upazila"),
  };
}
