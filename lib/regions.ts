import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FeatureCollection, MultiPolygon, Polygon, Position } from "geojson";

export type Bounds = [west: number, south: number, east: number, north: number];
export type District = {
  code: string;
  name: string;
  bn: string;
  division: string;
  divisionBn: string;
  center: [number, number];
  bounds: Bounds;
};
export type Upazila = { code: string; name: string; bn: string; district: string; center: [number, number]; bounds: Bounds };

type LookupProperties = { name: string; bn: string; district: string; districtBn: string; division: string };
type Area = { properties: LookupProperties; polygons: Position[][][]; bounds: Bounds };

const geoFile = (name: string) => path.join(process.cwd(), "data", "geo", name);

type Regions = { districts: District[]; upazilas: Upazila[] };
let regionsPromise: Promise<Regions> | undefined;
/** Names, label positions and bounds of every district and upazila. */
export function loadRegions(): Promise<Regions> {
  return (regionsPromise ??= readFile(geoFile("regions.json"), "utf8").then((text) => JSON.parse(text)));
}

let areasPromise: Promise<Area[]> | undefined;
function loadAreas(): Promise<Area[]> {
  return (areasPromise ??= readFile(geoFile("lookup.json"), "utf8").then((text) => {
    const collection: FeatureCollection<Polygon | MultiPolygon, LookupProperties> = JSON.parse(text);
    return collection.features.map(({ geometry, properties }) => {
      const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
      const bounds: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [outer] of polygons) {
        for (const [lng, lat] of outer) {
          bounds[0] = Math.min(bounds[0], lng);
          bounds[1] = Math.min(bounds[1], lat);
          bounds[2] = Math.max(bounds[2], lng);
          bounds[3] = Math.max(bounds[3], lat);
        }
      }
      return { properties, polygons, bounds };
    });
  }));
}

function insideRing(lng: number, lat: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const insidePolygon = (lng: number, lat: number, [outer, ...holes]: Position[][]) =>
  insideRing(lng, lat, outer) && !holes.some((hole) => insideRing(lng, lat, hole));

/** Beaches and river mouths can sit just outside the official shoreline. */
const SHORE_TOLERANCE_KM = 2;

/** Finds the administrative area a coordinate is in, by geometry rather than by name. Null outside Bangladesh. */
export async function findArea(latitude: number, longitude: number): Promise<LookupProperties | null> {
  const areas = await loadAreas();
  for (const area of areas) {
    const [west, south, east, north] = area.bounds;
    if (longitude < west || longitude > east || latitude < south || latitude > north) continue;
    if (area.polygons.some((polygon) => insidePolygon(longitude, latitude, polygon))) return area.properties;
  }

  const kmPerLng = 111.32 * Math.cos((latitude * Math.PI) / 180);
  let nearest: { area: Area; km: number } | null = null;
  for (const area of areas) {
    const [west, south, east, north] = area.bounds;
    const margin = 0.03;
    if (longitude < west - margin || longitude > east + margin || latitude < south - margin || latitude > north + margin) continue;
    for (const [outer] of area.polygons) {
      for (const [lng, lat] of outer) {
        const km = Math.hypot((lng - longitude) * kmPerLng, (lat - latitude) * 110.6);
        if (km <= SHORE_TOLERANCE_KM && (!nearest || km < nearest.km)) nearest = { area, km };
      }
    }
  }
  return nearest?.area.properties ?? null;
}
