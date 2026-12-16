import type { ExpressionSpecification, RasterDEMSourceSpecification, StyleSpecification, SymbolLayerSpecification } from "maplibre-gl";
import type { Region } from "@/lib/explore";
import { mainland } from "@/lib/silhouette";

/** Zoom at which the map switches from districts to upazilas, and from upazilas to single pins. */
export const UPAZILA_ZOOM = 7.6;
export const PIN_ZOOM = 9.75;

const ink = { land: "#e9eed8", water: "#9cc3cb", waterDeep: "#7eaab5", halo: "#fbfbf4", text: "#3a5745", page: "#f7f5ed" };

const bengali = ["U+0951-0952", "U+0964-0965", "U+0980-09FE", "U+200C-200D", "U+25CC"];
const label: ExpressionSpecification = ["coalesce", ["get", "name:bn"], ["get", "name"]];
const insideBangladesh: ExpressionSpecification = ["within", { type: "Polygon", coordinates: [mainland] }];

/** Detailed map tiles are only requested from here on. The wider view uses files from this website. */
const DETAIL_ZOOM = 7.2;

/**
 * The whole look of the map. Place, river and road data come from OpenStreetMap through OpenFreeMap;
 * administrative borders are the official ones from the Bangladesh Bureau of Statistics.
 */
export function createMapStyle({ origin, districts, terrain }: { origin: string; districts: Region[]; terrain: boolean }): StyleSpecification {
  const most = Math.max(1, ...districts.map((district) => district.videos));
  const share = Object.fromEntries(districts.map((district) => [district.code, Math.sqrt(district.videos / most)]));
  const codes = districts.map((district) => district.code);
  const hasVideos: ExpressionSpecification = ["in", ["get", "code"], ["literal", codes]];
  const shareOf: ExpressionSpecification = ["number", ["get", ["get", "code"], ["literal", share]], 0];

  // Prepared by scripts/build-relief.mjs. Bangladesh is flat enough that zoom 9 holds all the shape there is.
  const relief: RasterDEMSourceSpecification = {
    type: "raster-dem",
    tiles: [`${origin}/geo/relief/{z}/{x}/{y}.webp`],
    encoding: "terrarium",
    tileSize: 256,
    minzoom: 5,
    maxzoom: 9,
    bounds: [88.0, 20.55, 92.7, 26.65],
    attribution: '<a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener">Terrain Tiles</a>',
  };

  const placeLabel = (id: string, classes: string[], minzoom: number, size: ExpressionSpecification): SymbolLayerSpecification => ({
    id,
    type: "symbol",
    source: "osm",
    "source-layer": "place",
    minzoom,
    filter: ["all", ["in", ["get", "class"], ["literal", classes]], insideBangladesh],
    layout: {
      "text-field": label,
      "text-font": ["Hind Siliguri"],
      "text-size": size,
      "text-max-width": 8,
      "text-padding": 6,
      "symbol-sort-key": ["coalesce", ["get", "rank"], 20],
    },
    paint: { "text-color": ink.text, "text-halo-color": ink.halo, "text-halo-width": 1.6 },
  });

  return {
    version: 8,
    "font-faces": {
      "Hind Siliguri": [
        { url: `${origin}/fonts/hind-siliguri-bengali.woff2`, "unicode-range": bengali },
        { url: `${origin}/fonts/hind-siliguri-latin.woff2`, "unicode-range": ["U+0000-00FF", "U+2000-200B", "U+200E-206F"] },
      ],
    },
    sky: { "sky-color": ink.page, "horizon-color": ink.page, "fog-color": ink.page, "sky-horizon-blend": 0.5 },
    light: { anchor: "viewport", color: "#fffdf2", intensity: 0.35, position: [1.3, 210, 35] },
    sources: {
      osm: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
      relief,
      ...(terrain && { ground: relief }),
      rivers: { type: "geojson", data: `${origin}/geo/rivers.json` },
      outline: {
        type: "geojson",
        data: `${origin}/geo/outline.json`,
        attribution: '<a href="https://data.humdata.org/dataset/cod-ab-bgd" target="_blank" rel="noopener">BBS/OCHA</a>',
      },
      districts: { type: "geojson", data: `${origin}/geo/districts.json`, promoteId: "code" },
    },
    ...(terrain && { terrain: { source: "ground", exaggeration: 2.4 } }),
    layers: [
      { id: "land", type: "background", paint: { "background-color": ink.land } },
      {
        id: "landcover",
        type: "fill",
        source: "osm",
        "source-layer": "landcover",
        minzoom: DETAIL_ZOOM,
        paint: {
          "fill-color": ["match", ["get", "class"], "wood", "#bfd2ae", "grass", "#dbe5c6", "farmland", "#e6ebcf", "wetland", "#c9ddd0", "sand", "#efe6cd", ink.land],
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], DETAIL_ZOOM, 0, DETAIL_ZOOM + 0.8, 0.85],
          "fill-antialias": false,
        },
      },
      {
        id: "residential",
        type: "fill",
        source: "osm",
        "source-layer": "landuse",
        minzoom: 9,
        filter: ["==", ["get", "class"], "residential"],
        paint: { "fill-color": "#ebe3d0", "fill-opacity": 0.8, "fill-antialias": false },
      },
      {
        id: "hills",
        type: "hillshade",
        source: "relief",
        paint: {
          "hillshade-shadow-color": "#3f5f48",
          "hillshade-highlight-color": "#fffdf0",
          "hillshade-accent-color": "#7a9468",
          "hillshade-exaggeration": ["interpolate", ["linear"], ["zoom"], 6, 0.85, 12, 0.25],
        },
      },
      {
        id: "waterways",
        type: "line",
        source: "osm",
        "source-layer": "waterway",
        minzoom: DETAIL_ZOOM,
        paint: {
          "line-color": ink.water,
          "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 7, ["match", ["get", "class"], "river", 0.7, 0.2], 14, ["match", ["get", "class"], "river", 5, 2]],
        },
      },
      { id: "rivers", type: "fill", source: "rivers", maxzoom: 9, paint: { "fill-color": ink.water } },
      { id: "water", type: "fill", source: "osm", "source-layer": "water", minzoom: DETAIL_ZOOM, paint: { "fill-color": ink.water } },
      {
        id: "roads-small",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        minzoom: 11.5,
        filter: ["in", ["get", "class"], ["literal", ["tertiary", "minor", "service", "track", "path"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": "#fffdf4",
          "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 11.5, 0.5, 17, ["match", ["get", "class"], "path", 2, 7]],
        },
      },
      {
        id: "roads-main-edge",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        minzoom: 8,
        filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#cdbd9c", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 8, 0.8, 17, 15], "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0, 9, 1] },
      },
      {
        id: "roads-main",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        minzoom: 9.5,
        filter: ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary", "secondary"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#fff8e6", "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 9.5, 0.6, 17, 12] },
      },
      {
        id: "rail",
        type: "line",
        source: "osm",
        "source-layer": "transportation",
        minzoom: 10,
        filter: ["==", ["get", "class"], "rail"],
        paint: { "line-color": "#a38c6f", "line-width": 1.1, "line-dasharray": [4, 2] },
      },
      {
        id: "district-tint",
        type: "fill",
        source: "districts",
        paint: {
          "fill-color": ["case", ["boolean", ["feature-state", "hover"], false], "#8fae7f", hasVideos, "#a9c495", "#ffffff"],
          "fill-opacity": [
            "interpolate", ["linear"], ["zoom"],
            6.5, ["case", ["boolean", ["feature-state", "hover"], false], 0.5, hasVideos, 0.55, 0.01],
            9, ["case", hasVideos, 0.18, 0.01],
            11, 0.01,
          ],
        },
      },
      {
        id: "district-lines",
        type: "line",
        source: "districts",
        paint: {
          "line-color": "#6f8a68",
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 8, 1.4, 12, 2.2],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.45, 8, 0.8],
        },
      },
      {
        id: "division-lines",
        type: "line",
        source: "outline",
        filter: ["==", ["get", "kind"], "division"],
        paint: { "line-color": "#4d6f52", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.9, 9, 2.2], "line-opacity": 0.75 },
      },
      // Everything outside the country takes the colour of the page, so Bangladesh stands on its own.
      { id: "mask", type: "fill", source: "outline", filter: ["==", ["get", "kind"], "mask"], paint: { "fill-color": ink.page, "fill-antialias": false } },
      {
        id: "coast-shadow",
        type: "line",
        source: "outline",
        maxzoom: DETAIL_ZOOM,
        filter: ["==", ["get", "kind"], "coast"],
        layout: { "line-join": "round" },
        paint: { "line-color": "#3c5a41", "line-width": 16, "line-blur": 16, "line-translate": [3, 9], "line-translate-anchor": "viewport", "line-opacity": 0.3 },
      },
      {
        id: "country-line",
        type: "line",
        source: "outline",
        filter: ["==", ["get", "kind"], "country"],
        layout: { "line-join": "round" },
        paint: {
          "line-color": "#3f6b4b",
          "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 7, 0.9, 10, 3],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], 5.5, 0.55, 7.5, 1],
        },
      },
      {
        id: "district-blocks",
        type: "fill-extrusion",
        source: "districts",
        maxzoom: UPAZILA_ZOOM + 0.4,
        filter: hasVideos,
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], shareOf, 0, "#9dba89", 1, "#5d8a5c"],
          "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 5, ["+", 9000, ["*", 24000, shareOf]], 7, ["+", 6000, ["*", 15000, shareOf]], UPAZILA_ZOOM + 0.3, 0],
          "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], 6.9, 0.94, UPAZILA_ZOOM + 0.3, 0],
          "fill-extrusion-vertical-gradient": true,
        },
      },
      {
        id: "buildings",
        type: "fill-extrusion",
        source: "osm",
        "source-layer": "building",
        minzoom: 14,
        paint: {
          "fill-extrusion-color": "#e7dcc6",
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 4],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.85,
        },
      },
      {
        id: "river-names",
        type: "symbol",
        source: "osm",
        "source-layer": "waterway",
        minzoom: 9,
        filter: ["==", ["get", "class"], "river"],
        layout: { "symbol-placement": "line", "text-field": label, "text-font": ["Hind Siliguri"], "text-size": 13, "symbol-spacing": 420 },
        paint: { "text-color": "#3f7482", "text-halo-color": "#e4f0f1", "text-halo-width": 1.4 },
      },
      {
        id: "district-names",
        type: "symbol",
        source: "outline",
        maxzoom: 9,
        // Districts with videos already carry a pin with their name in the widest view.
        filter: ["all", ["==", ["get", "kind"], "name"], ["!", hasVideos]],
        layout: { "text-field": ["get", "bn"], "text-font": ["Hind Siliguri"], "text-size": ["interpolate", ["linear"], ["zoom"], 5.5, 10.5, 8.5, 18], "text-max-width": 6 },
        paint: { "text-color": "#48634f", "text-halo-color": "#f2f4e6", "text-halo-width": 1.4, "text-opacity": ["interpolate", ["linear"], ["zoom"], 8, 1, 9, 0] },
      },
      placeLabel("places-small", ["village", "hamlet", "suburb", "quarter", "neighbourhood"], 11, ["interpolate", ["linear"], ["zoom"], 11, 11, 15, 15]),
      placeLabel("places-town", ["town"], 8.8, ["interpolate", ["linear"], ["zoom"], 8.8, 12, 14, 18]),
      placeLabel("places-city", ["city"], 8.4, ["interpolate", ["linear"], ["zoom"], 8.4, 14, 12, 19]),
    ],
  };
}

/** Added the first time a visitor zooms in, because the file is the largest one. */
export function upazilaLayers(origin: string, codes: string[]) {
  const hasVideos: ExpressionSpecification = ["in", ["get", "code"], ["literal", codes]];
  return {
    source: { type: "geojson", data: `${origin}/geo/upazilas.json`, promoteId: "code" } as const,
    layers: [
      {
        id: "upazila-tint",
        type: "fill",
        source: "upazilas",
        minzoom: UPAZILA_ZOOM - 0.4,
        paint: {
          "fill-color": ["case", ["boolean", ["feature-state", "hover"], false], "#7fa36f", hasVideos, "#93b580", "#ffffff"],
          "fill-opacity": [
            "interpolate", ["linear"], ["zoom"],
            UPAZILA_ZOOM - 0.4, 0.01,
            UPAZILA_ZOOM + 0.4, ["case", ["boolean", ["feature-state", "hover"], false], 0.6, hasVideos, 0.5, 0.01],
            PIN_ZOOM + 0.5, ["case", hasVideos, 0.16, 0.01],
            12, 0.01,
          ],
        },
      },
      {
        id: "upazila-lines",
        type: "line",
        source: "upazilas",
        minzoom: UPAZILA_ZOOM - 0.4,
        paint: {
          "line-color": "#5f7f5c",
          "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.7, 12, 1.6],
          "line-dasharray": [3, 2],
          "line-opacity": ["interpolate", ["linear"], ["zoom"], UPAZILA_ZOOM - 0.4, 0, UPAZILA_ZOOM + 0.4, 0.75],
        },
      },
    ] satisfies StyleSpecification["layers"],
  };
}
