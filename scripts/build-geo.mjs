/**
 * Rebuilds the Bangladesh boundary data from its official sources.
 * You only need this if the government changes administrative boundaries.
 *
 *   npm run geo:build
 *
 * Sources
 *   Boundaries:  OCHA / Bangladesh Bureau of Statistics COD-AB (CC BY-IGO)
 *                https://data.humdata.org/dataset/cod-ab-bgd
 *   Bangla names: github.com/nuhil/bangladesh-geocode (MIT), matched by official BBS code
 *
 * Outputs
 *   public/geo/districts.json  light polygons for the map
 *   public/geo/upazilas.json   light polygons, loaded only once a visitor zooms in
 *   public/geo/outline.json    division borders, country outline, the mask around it, district names
 *   lib/silhouette.ts          tiny outline of the country as an SVG path
 *   data/geo/lookup.json       precise polygons, server only, for point-in-polygon
 *   data/geo/regions.json      names, label positions and bounds, server only
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const BOUNDARIES_URL =
  "https://data.humdata.org/dataset/401d3fae-4262-48c9-891f-461fd776d49b/resource/6f9c8c5c-3388-4813-8b0f-7b53b6f687ad/download/bgd_admin_boundaries.geojson.zip";
const NAMES_URL = "https://raw.githubusercontent.com/nuhil/bangladesh-geocode/master";

// City corporations are not in the upazila name list.
const CITY_BN = {
  "Barishal City Corporation": "বরিশাল সিটি কর্পোরেশন",
  "Chattogram City Corporation": "চট্টগ্রাম সিটি কর্পোরেশন",
  "Cumilla City Corporation": "কুমিল্লা সিটি কর্পোরেশন",
  "Dhaka South City Corporation": "ঢাকা দক্ষিণ সিটি কর্পোরেশন",
  "Dhaka North City Corporation": "ঢাকা উত্তর সিটি কর্পোরেশন",
  "Gazipur City Corporation": "গাজীপুর সিটি কর্পোরেশন",
  "Narayanganj City Corporation": "নারায়ণগঞ্জ সিটি কর্পোরেশন",
  "Khulna City Corporation": "খুলনা সিটি কর্পোরেশন",
  "Mymensingh City Corporation": "ময়মনসিংহ সিটি কর্পোরেশন",
  "Rajshahi City Corporation": "রাজশাহী সিটি কর্পোরেশন",
  "Rangpur City Corporation": "রংপুর সিটি কর্পোরেশন",
  "Sylhet City Corporation": "সিলেট সিটি কর্পোরেশন",
};

const root = path.resolve(import.meta.dirname, "..");
const work = process.env.GEO_WORK_DIR ?? path.join(tmpdir(), "bd-geo-build");
mkdirSync(work, { recursive: true });

async function download(url, file) {
  const target = path.join(work, file);
  if (!existsSync(target)) {
    console.log(`downloading ${file}`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url} returned ${res.status}`);
    writeFileSync(target, Buffer.from(await res.arrayBuffer()));
  }
  return target;
}

function mapshaper(...args) {
  execFileSync("npx", ["--yes", "mapshaper@0.6", ...args], {
    cwd: work,
    stdio: ["ignore", "ignore", "inherit"],
    shell: process.platform === "win32",
  });
}

const readJson = (file) => JSON.parse(readFileSync(path.join(work, file), "utf8"));

async function names(kind) {
  const raw = JSON.parse(readFileSync(await download(`${NAMES_URL}/${kind}/${kind}.json`, `names-${kind}.json`), "utf8"));
  const rows = raw.find((part) => part.type === "table")?.data ?? raw;
  return new Map(rows.map((row) => [row.bbs_code, row.bn_name]));
}

function boundsOf(geometry) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const visit = (c) => {
    if (typeof c[0] === "number") {
      box[0] = Math.min(box[0], c[0]);
      box[1] = Math.min(box[1], c[1]);
      box[2] = Math.max(box[2], c[0]);
      box[3] = Math.max(box[3], c[1]);
    } else c.forEach(visit);
  };
  visit(geometry.coordinates);
  return box.map((n) => +n.toFixed(4));
}

await download(BOUNDARIES_URL, "boundaries.zip");
mapshaper("boundaries.zip", "-o", "raw", "format=geojson", "force");
const [divBn, disBn, upaBn] = [await names("divisions"), await names("districts"), await names("upazilas")];

// Attach the short property set everything else uses.
const source = readJson("raw/bgd_admin3.json");
const missing = [];
for (const feature of source.features) {
  const p = feature.properties;
  const bn = upaBn.get(p.adm3_srcid) ?? CITY_BN[p.adm3_name];
  if (!bn) missing.push(p.adm3_name);
  feature.properties = {
    code: p.adm3_srcid,
    name: p.adm3_name,
    bn,
    district: p.adm2_name,
    districtBn: disBn.get(p.adm2_srcid),
    districtCode: p.adm2_srcid,
    division: p.adm1_name,
    divisionBn: divBn.get(p.adm1_srcid),
    divisionCode: p.adm1_srcid,
  };
}
if (missing.length) throw new Error(`No Bangla name for: ${missing.join(", ")}`);
writeFileSync(path.join(work, "adm3.geojson"), JSON.stringify(source));

const copyFields = "copy-fields=name,bn,division,divisionBn";
// Precise copy for the server (about 25 m tolerance).
mapshaper("adm3.geojson", "-simplify", "visvalingam", "interval=25", "keep-shapes", "-clean",
  "-o", "lookup.json", "format=geojson", "precision=0.00001", "force");
// Light copies for the browser. Districts are dissolved from the same arcs, so borders line up.
mapshaper("adm3.geojson", "-simplify", "visvalingam", "weighted", "interval=260", "keep-shapes", "-clean",
  "-filter-islands", "min-area=0.4km2", "-filter-fields", "code,name,bn,district,districtCode",
  "-o", "upazilas.json", "format=geojson", "precision=0.0001", "force");
mapshaper("adm3.geojson", "-simplify", "visvalingam", "weighted", "interval=420", "keep-shapes", "-clean",
  "-each", "\"code=districtCode,name=district,bn=districtBn\"",
  "-dissolve", "code", copyFields, "-filter-islands", "min-area=1.5km2",
  "-o", "districts.json", "format=geojson", "precision=0.0001", "force");
mapshaper("districts.json", "-innerlines", "\"where=A.division!==B.division\"",
  "-o", "division-lines.json", "format=geojson", "precision=0.0001", "force");
mapshaper("districts.json", "-dissolve", "-o", "country.json", "format=geojson", "precision=0.0001", "force");
// A very light outline for the loading state and other illustrations.
mapshaper("country.json", "-filter-islands", "min-area=120km2", "-simplify", "visvalingam", "weighted", "interval=4000",
  "-o", "silhouette.json", "format=geojson", "precision=0.001", "force");
// The wide view draws a calmer coast: at that size the Sundarbans channels would be a solid dark patch.
mapshaper("country.json", "-filter-islands", "min-area=260km2", "-simplify", "visvalingam", "weighted", "interval=1400",
  "-o", "coast.json", "format=geojson", "precision=0.0001", "force");
mapshaper("districts.json", "-points", "inner", "-o", "district-points.json", "format=geojson", "precision=0.0001", "force");
mapshaper("upazilas.json", "-points", "inner", "-o", "upazila-points.json", "format=geojson", "precision=0.0001", "force");

const geometries = (file) => {
  const json = readJson(file);
  return json.features?.map((f) => f.geometry) ?? json.geometries;
};
const country = geometries("country.json")[0];
const countryPolygons = country.type === "Polygon" ? [country.coordinates] : country.coordinates;
const outline = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { kind: "country" }, geometry: country },
    { type: "Feature", properties: { kind: "coast" }, geometry: geometries("coast.json")[0] },
    ...geometries("division-lines.json").map((geometry) => ({ type: "Feature", properties: { kind: "division" }, geometry })),
    {
      type: "Feature",
      properties: { kind: "mask" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [[40, -20], [140, -20], [140, 60], [40, 60], [40, -20]],
          ...countryPolygons.map((rings) => [...rings[0]].reverse()),
        ],
      },
    },
  ],
};

const districts = readJson("districts.json");
for (const { geometry, properties } of readJson("district-points.json").features) {
  outline.features.push({ type: "Feature", properties: { kind: "name", code: properties.code, bn: properties.bn }, geometry });
}
const upazilas = readJson("upazilas.json");
const pointOf = (file) => new Map(readJson(file).features.map((f) => [f.properties.code, f.geometry.coordinates]));
const [districtPoint, upazilaPoint] = [pointOf("district-points.json"), pointOf("upazila-points.json")];
const regions = {
  districts: districts.features.map((f) => ({
    code: f.properties.code,
    name: f.properties.name,
    bn: f.properties.bn,
    division: f.properties.division,
    divisionBn: f.properties.divisionBn,
    center: districtPoint.get(f.properties.code),
    bounds: boundsOf(f.geometry),
  })),
  upazilas: upazilas.features.map((f) => ({
    code: f.properties.code,
    name: f.properties.name,
    bn: f.properties.bn,
    district: f.properties.district,
    center: upazilaPoint.get(f.properties.code),
    bounds: boundsOf(f.geometry),
  })),
};

const write = (file, data) => {
  const target = path.join(root, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(data));
  console.log(`${file}  ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
};
write("public/geo/districts.json", districts);
write("public/geo/upazilas.json", upazilas);
write("public/geo/outline.json", outline);
write("data/geo/regions.json", regions);

// Web Mercator, scaled to a 100 unit wide drawing.
const silhouette = geometries("silhouette.json")[0];
const rings = (silhouette.type === "Polygon" ? [silhouette.coordinates] : silhouette.coordinates).map((polygon) => polygon[0]);
const project = ([lng, lat]) => [lng, (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI];
const projected = rings.map((ring) => ring.map(project));
const xs = projected.flat().map((p) => p[0]);
const ys = projected.flat().map((p) => p[1]);
const [west, north] = [Math.min(...xs), Math.max(...ys)];
const scale = 100 / (Math.max(...xs) - west);
const svgPath = projected
  .map((ring) => `M${ring.slice(0, -1).map(([x, y]) => `${((x - west) * scale).toFixed(1)} ${((north - y) * scale).toFixed(1)}`).join("L")}Z`)
  .join("");
const height = Math.ceil((north - Math.min(...ys)) * scale);
writeFileSync(
  path.join(root, "lib", "silhouette.ts"),
  `/** Outline of Bangladesh, generated by scripts/build-geo.mjs. */\nexport const silhouette = {\n  viewBox: "0 0 100 ${height}",\n  path: "${svgPath}",\n};\n\n/** The mainland as longitude/latitude pairs, used to keep foreign place names off the map. */\nexport const mainland: [number, number][] = ${JSON.stringify(rings.toSorted((a, b) => b.length - a.length)[0])};\n`,
);
write("data/geo/lookup.json", readJson("lookup.json"));
console.log(`${regions.districts.length} districts, ${regions.upazilas.length} upazilas and city corporations`);
if (!process.env.GEO_WORK_DIR) rmSync(work, { recursive: true, force: true });
