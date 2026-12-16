/**
 * Prepares the hills and the large rivers for the zoomed-out map, so the first view loads from this
 * website's own servers instead of waiting for dozens of tiles from the other side of the world.
 * Run scripts/build-geo.mjs first. You only need this if you want to refresh the source data.
 *
 *   npm run geo:relief
 *
 * Sources: Terrain Tiles on AWS Open Data; OpenStreetMap water through OpenFreeMap (ODbL).
 * Outputs: public/geo/relief/{z}/{x}/{y}.webp and public/geo/rivers.json
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import sharp from "sharp";

const BOUNDS = [88.0, 20.55, 92.7, 26.65];
const ZOOMS = [5, 6, 7, 8, 9];
const RIVER_ZOOM = 8;
const SIZE = 256;

const root = path.resolve(import.meta.dirname, "..");
const work = process.env.GEO_WORK_DIR ?? path.join(tmpdir(), "bd-relief-build");
mkdirSync(work, { recursive: true });

const country = JSON.parse(readFileSync(path.join(root, "public/geo/outline.json"), "utf8")).features.find((f) => f.properties.kind === "country").geometry;
const rings = (country.type === "Polygon" ? [country.coordinates] : country.coordinates).flat();

const tileX = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z);
const tileY = (lat, z) => Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z);
const latOf = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
const tilesAt = (z) => {
  const list = [];
  for (let x = tileX(BOUNDS[0], z); x <= tileX(BOUNDS[2], z); x++) for (let y = tileY(BOUNDS[3], z); y <= tileY(BOUNDS[1], z); y++) list.push({ z, x, y });
  return list;
};

async function download(url, file) {
  const target = path.join(work, file);
  if (existsSync(target)) return readFileSync(target);
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      writeFileSync(target, bytes);
      return bytes;
    } catch (error) {
      if (attempt === 5) throw error;
    }
  }
}

async function inParallel(items, count, run) {
  const queue = [...items];
  await Promise.all(Array.from({ length: count }, async () => {
    for (let item = queue.shift(); item; item = queue.shift()) await run(item);
  }));
}

/** Longitudes where a line of latitude enters and leaves the country. */
function crossings(lat) {
  const found = [];
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat) found.push(((xj - xi) * (lat - yi)) / (yj - yi) + xi);
    }
  }
  return found.sort((a, b) => a - b);
}

// ---- Hills -------------------------------------------------------------------------------------
const reliefDir = path.join(root, "public/geo/relief");
rmSync(reliefDir, { recursive: true, force: true });
let reliefBytes = 0;
const reliefTiles = ZOOMS.flatMap(tilesAt);
await inParallel(reliefTiles, 12, async ({ z, x, y }) => {
  const source = await download(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, `dem-${z}-${x}-${y}.png`);
  const { data } = await sharp(source).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(SIZE * SIZE * 3);
  for (let row = 0; row < SIZE; row++) {
    const spans = crossings(latOf(y + (row + 0.5) / SIZE, z));
    for (let col = 0; col < SIZE; col++) {
      const at = (row * SIZE + col) * 3;
      const lng = ((x + (col + 0.5) / SIZE) / 2 ** z) * 360 - 180;
      const inside = spans.filter((edge) => edge < lng).length % 2 === 1;
      const metres = data[at] * 256 + data[at + 1] + data[at + 2] / 256 - 32768;
      // Whole metres, and sea level outside the country: invisible to the eye, far smaller to send.
      const value = 32768 + (inside ? Math.max(0, Math.round(metres)) : 0);
      out[at] = value >> 8;
      out[at + 1] = value & 255;
    }
  }
  const target = path.join(reliefDir, String(z), String(x), `${y}.webp`);
  mkdirSync(path.dirname(target), { recursive: true });
  const webp = await sharp(out, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer();
  reliefBytes += webp.length;
  writeFileSync(target, webp);
});
console.log(`relief  ${reliefTiles.length} tiles, ${(reliefBytes / 1024).toFixed(0)} KB in total`);

// ---- Rivers ------------------------------------------------------------------------------------
const { tiles } = await (await fetch("https://tiles.openfreemap.org/planet")).json();
const water = [];
await inParallel(tilesAt(RIVER_ZOOM), 6, async ({ z, x, y }) => {
  const bytes = await download(tiles[0].replace("{z}", z).replace("{x}", x).replace("{y}", y), `osm-${z}-${x}-${y}.pbf`);
  const layer = new VectorTile(new PbfReader(bytes)).layers.water;
  for (let i = 0; i < (layer?.length ?? 0); i++) water.push({ type: "Feature", properties: {}, geometry: layer.feature(i).toGeoJSON(x, y, z).geometry });
});
writeFileSync(path.join(work, "water.json"), JSON.stringify({ type: "FeatureCollection", features: water }));
writeFileSync(path.join(work, "clip.json"), JSON.stringify(country));
execFileSync(
  "npx",
  ["--yes", "mapshaper@0.6", "water.json", "-clean", "-dissolve2", "-clip", "clip.json", "-explode", "-filter-islands", "min-area=0.8km2",
    "-filter", "\"this.area > 800000\"", "-simplify", "visvalingam", "weighted", "interval=260", "keep-shapes", "-dissolve2", "-o", "rivers.json", "format=geojson", "precision=0.0001", "force"],
  { cwd: work, stdio: "inherit", shell: process.platform === "win32" },
);
const rivers = readFileSync(path.join(work, "rivers.json"));
writeFileSync(path.join(root, "public/geo/rivers.json"), rivers);
console.log(`rivers  ${(rivers.length / 1024).toFixed(0)} KB`);
if (!process.env.GEO_WORK_DIR) rmSync(work, { recursive: true, force: true });
