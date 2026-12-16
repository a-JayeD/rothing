import "maplibre-gl/dist/maplibre-gl.css";
import { setWorkerUrl } from "maplibre-gl";

// The bundler has to be told about the worker file. Import MapLibre from here, so that is always done.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

export { AttributionControl, Map as MapLibreMap, Marker, NavigationControl } from "maplibre-gl";
export type { MapGeoJSONFeature, MapMouseEvent } from "maplibre-gl";
