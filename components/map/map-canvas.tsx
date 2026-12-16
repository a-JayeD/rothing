"use client";

import { ArrowUpRight, Box, MapPin, Maximize2, Minimize2, Minus, Play, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Supercluster from "supercluster";
import { Cover } from "@/components/cover";
import { useExplorer } from "@/components/explorer";
import type { Region } from "@/lib/explore";
import { bn } from "@/lib/format";
import type { Bounds } from "@/lib/regions";
import { AttributionControl, MapLibreMap, Marker, type MapGeoJSONFeature, type MapMouseEvent } from "./maplibre";
import { createMapStyle, PIN_ZOOM, UPAZILA_ZOOM, upazilaLayers } from "./map-style";

export type Area = { code: string; name: string };
export type View = { level: "country" | "district" | "pins"; district: Area | null; upazila: Area | null };

const COUNTRY: Bounds = [88.0, 20.6, 92.7, 26.65];
const TILT = 46;
const PILL_HEIGHT = 40;
const isWide = () => window.matchMedia("(min-width: 1024px)").matches;
const hasMouse = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Space the floating panels cover, so "centred" means centred in what is left. */
function roomFor(view: "country" | "area" | "place", map: MapLibreMap) {
  if (!isWide()) {
    const height = map.getContainer().clientHeight;
    // The bottom sheet leaves the top 36% of the screen free.
    if (view === "place") return { left: 0, right: 0, top: 40, bottom: Math.max(0, height - window.innerHeight * 0.36) };
    // Tilting brings the south closer and so wider, and the coast there reaches far to the east.
    if (view === "country") return { left: 0, right: map.getContainer().clientWidth * 0.1, top: 0, bottom: 130 };
    return { left: 0, right: 0, top: 50, bottom: 110 };
  }
  if (view === "country") return { left: window.innerWidth * 0.28, right: 30, top: 0, bottom: 150 };
  return { left: 420, right: 40, top: 40, bottom: 20 };
}

function zoomToFit(map: MapLibreMap, [west, south, east, north]: Bounds, room: ReturnType<typeof roomFor>) {
  const { clientWidth, clientHeight } = map.getContainer();
  const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  const width = Math.max(120, clientWidth - room.left - room.right - 32) / ((east - west) / 360);
  // Tilting the camera squeezes the map vertically, which leaves room to be a little closer.
  const height = Math.max(120, clientHeight - room.top - room.bottom - 32) / (mercator(north) - mercator(south)) / 0.75;
  return Math.log2(Math.min(width, height) / 512);
}

export type MapHandle = { goHome: () => void; goTo: (region: Region | string) => void };

export default function MapCanvas({
  immersive,
  onImmersiveChange,
  onView,
  onReady,
  onFailure,
  handleRef,
}: {
  immersive: boolean;
  onImmersiveChange: (immersive: boolean) => void;
  onView: (view: View) => void;
  onReady: () => void;
  onFailure: () => void;
  handleRef: React.RefObject<MapHandle | null>;
}) {
  const { explore, region, location, selected, select } = useExplorer();
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [zoom, setZoom] = useState(5);
  const [bounds, setBounds] = useState<Bounds>(COUNTRY);
  const [tilted, setTilted] = useState(true);
  const [hovered, setHovered] = useState<string | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number; name: string } | null>(null);
  const callbacks = useRef({ onView, onReady, onFailure });
  useEffect(() => {
    callbacks.current = { onView, onReady, onFailure };
  });

  const level = zoom < UPAZILA_ZOOM ? "country" : zoom < PIN_ZOOM ? "district" : "pins";

  // ---- Create the map once -------------------------------------------------------------------
  useEffect(() => {
    const element = container.current!;
    let instance: MapLibreMap;
    const origin = window.location.origin;
    // Terrain roughly doubles the drawing work. Phones get the same relief as shading instead.
    const terrain = hasMouse() && (navigator.hardwareConcurrency ?? 8) >= 4;
    try {
      instance = new MapLibreMap({
        container: element,
        style: createMapStyle({ origin, districts: explore.districts, terrain }),
        center: [90.35, 23.75],
        zoom: 4.9,
        pitch: 0,
        bearing: 0,
        minZoom: 4.6,
        maxZoom: 17,
        maxPitch: 65,
        maxBounds: [[78, 14], [103, 33]],
        attributionControl: false,
        cooperativeGestures: true,
        fadeDuration: 200,
        locale: {
          "Map.Title": "বাংলাদেশের ভিডিও মানচিত্র",
          "CooperativeGesturesHandler.WindowsHelpText": "জুম করতে মানচিত্রে একবার ক্লিক করুন",
          "CooperativeGesturesHandler.MacHelpText": "জুম করতে মানচিত্রে একবার ক্লিক করুন",
          "CooperativeGesturesHandler.MobileHelpText": "মানচিত্র সরাতে দুই আঙুল ব্যবহার করুন",
          "AttributionControl.ToggleAttribution": "মানচিত্রের তথ্যসূত্র",
        },
      });
    } catch {
      callbacks.current.onFailure();
      return;
    }
    instance.addControl(new AttributionControl({ compact: true }), "bottom-right");
    // On a phone the opened credits would sit on top of pins, so they start folded behind their button.
    const foldCredits = () => element.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");

    let upazilasAdded = false;
    const addUpazilas = () => {
      if (upazilasAdded || instance.getZoom() < UPAZILA_ZOOM - 0.8) return;
      upazilasAdded = true;
      const { source, layers } = upazilaLayers(origin, explore.upazilas.map((upazila) => upazila.code));
      instance.addSource("upazilas", source);
      for (const layer of layers) instance.addLayer(layer, "division-lines");
    };

    // Says which district and upazila the middle of the screen is in, from the boundary shapes.
    const reportView = () => {
      const current = instance.getZoom();
      const centre = instance.project(instance.getCenter());
      const areaAt = (layer: string): Area | null => {
        if (!instance.getLayer(layer)) return null;
        const feature = instance.queryRenderedFeatures(centre, { layers: [layer] })[0];
        return feature ? { code: String(feature.properties.code), name: String(feature.properties.bn) } : null;
      };
      callbacks.current.onView({
        level: current < UPAZILA_ZOOM ? "country" : current < PIN_ZOOM ? "district" : "pins",
        district: current < UPAZILA_ZOOM ? null : areaAt("district-tint"),
        upazila: current < PIN_ZOOM ? null : areaAt("upazila-tint"),
      });
    };
    const readCamera = () => {
      const box = instance.getBounds();
      setZoom(instance.getZoom());
      setBounds([box.getWest(), box.getSouth(), box.getEast(), box.getNorth()]);
      setTilted(instance.getPitch() > 10);
    };

    let drawnZoom = instance.getZoom();
    instance.on("zoom", () => {
      const current = instance.getZoom();
      const crossed = [UPAZILA_ZOOM, PIN_ZOOM].some((edge) => current < edge !== drawnZoom < edge);
      if (crossed || Math.abs(current - drawnZoom) > 0.5) {
        drawnZoom = current;
        readCamera();
        addUpazilas();
      }
    });
    instance.on("moveend", () => {
      drawnZoom = instance.getZoom();
      readCamera();
      addUpazilas();
      reportView();
    });
    instance.on("idle", reportView);

    // ---- Pointing at areas ----
    let lit: { source: string; id: string } | null = null;
    const light = (next: typeof lit) => {
      if (lit?.id === next?.id) return;
      if (lit) instance.setFeatureState(lit, { hover: false });
      if (next) instance.setFeatureState(next, { hover: true });
      lit = next;
    };
    const areaUnder = (event: MapMouseEvent): MapGeoJSONFeature | undefined => {
      const current = instance.getZoom();
      const layer = current < UPAZILA_ZOOM ? "district-tint" : "upazila-tint";
      if (current >= PIN_ZOOM || !instance.getLayer(layer)) return undefined;
      return instance.queryRenderedFeatures(event.point, { layers: [layer] })[0];
    };
    if (hasMouse()) {
      instance.on("mousemove", (event) => {
        const feature = instance.isMoving() ? undefined : areaUnder(event);
        light(feature ? { source: feature.source, id: String(feature.properties.code) } : null);
        setPointer(feature ? { x: event.point.x, y: event.point.y, name: `${feature.properties.bn}|${feature.properties.code}` } : null);
      });
      instance.on("mouseout", () => {
        light(null);
        setPointer(null);
      });
      // The page keeps scrolling past the map until the visitor shows they want to use it.
      instance.on("mousedown", () => instance.cooperativeGestures.disable());
    }

    // Show the country as soon as its shape is there; rivers, hills and roads fill in afterwards.
    const onShape = () => {
      if (!instance.isSourceLoaded("districts") || !instance.isSourceLoaded("outline")) return;
      instance.off("sourcedata", onShape);
      if (!isWide()) foldCredits();
      callbacks.current.onReady();
      setMap(instance);
    };
    instance.on("sourcedata", onShape);
    return () => {
      instance.remove();
      setMap(null);
    };
  }, [explore]);

  // ---- Camera --------------------------------------------------------------------------------
  const goHome = useCallback(() => {
    if (!map) return;
    const room = roomFor("country", map);
    map.flyTo({ center: [90.35, 23.72], zoom: zoomToFit(map, COUNTRY, room), pitch: TILT, bearing: -6, padding: room, duration: calm() ? 0 : 2200, essential: true });
  }, [map]);

  const goTo = useCallback(
    (target: Region | string) => {
      const area = typeof target === "string" ? region(target) : target;
      if (!map || !area) return;
      const [west, south, east, north] = area.bounds;
      const room = roomFor("area", map);
      const fit = zoomToFit(map, area.bounds, room);
      const zoomLevel = area.parent ? Math.min(Math.max(fit, PIN_ZOOM + 0.45), 12.5) : Math.min(Math.max(fit, UPAZILA_ZOOM + 0.3), PIN_ZOOM - 0.45);
      map.flyTo({ center: [(west + east) / 2, (south + north) / 2], zoom: zoomLevel, pitch: TILT + 4, bearing: 0, padding: room, duration: calm() ? 0 : 1800, essential: true });
    },
    [map, region],
  );

  useEffect(() => {
    handleRef.current = { goHome, goTo };
  }, [handleRef, goHome, goTo]);

  useEffect(() => {
    if (map) goHome();
  }, [map, goHome]);

  const selectedId = selected?.locationId;
  useEffect(() => {
    if (!map || !selectedId) return;
    const spot = location(selectedId);
    map.flyTo({
      center: [spot.lng, spot.lat],
      zoom: Math.max(map.getZoom(), 13.4),
      pitch: TILT + 8,
      padding: roomFor("place", map),
      duration: calm() ? 0 : 2000,
      essential: true,
    });
  }, [map, selectedId, location]);

  // Full-screen mode owns the page, so the map may use every gesture.
  useEffect(() => {
    if (!map) return;
    if (immersive) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
  }, [map, immersive]);

  // ---- Pins ----------------------------------------------------------------------------------
  const clusters = useMemo(() => {
    const index = new Supercluster<{ id: string; videos: number }, { videos: number }>({
      radius: 64,
      maxZoom: 14,
      map: ({ videos }) => ({ videos }),
      reduce: (total, { videos }) => {
        total.videos += videos;
      },
    });
    return index.load(
      explore.locations.map((spot) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [spot.lng, spot.lat] },
        properties: { id: spot.id, videos: spot.videoIds.length },
      })),
    );
  }, [explore]);

  const visible = useMemo(() => {
    if (level !== "pins") return [];
    const [west, south, east, north] = bounds;
    const margin = { x: (east - west) * 0.15, y: (north - south) * 0.15 };
    return clusters.getClusters([west - margin.x, south - margin.y, east + margin.x, north + margin.y], Math.floor(zoom));
  }, [clusters, level, bounds, zoom]);

  // ---- Hover preview: a short delay lets the pointer travel from the pin to the card ----------
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hover = useCallback((id: string | null) => {
    clearTimeout(closing.current);
    if (id) setHovered(id);
    else closing.current = setTimeout(() => setHovered(null), 160);
  }, []);
  useEffect(() => () => clearTimeout(closing.current), []);
  const previewed = level === "pins" && hovered && hovered !== selectedId && visible.some((item) => !("cluster" in item.properties) && item.properties.id === hovered) ? location(hovered) : null;

  // Labels of neighbouring areas would cover each other, so some stand on a taller stem.
  const regions = useMemo(() => {
    const areas = level === "country" ? explore.districts : level === "district" ? explore.upazilas : [];
    if (!map) return [];
    const taken: { left: number; right: number; top: number }[] = [];
    return areas
      .map((area) => ({ area, point: map.project(area.center) }))
      .toSorted((a, b) => b.point.y - a.point.y)
      .map(({ area, point }) => {
        const half = 34 + area.name.length * 4.2;
        let stem = 16;
        const clashes = () =>
          taken.some((other) => point.x - half < other.right && point.x + half > other.left && Math.abs(point.y - stem - other.top) < PILL_HEIGHT + 4);
        while (clashes() && stem < 260) stem += 8;
        taken.push({ left: point.x - half, right: point.x + half, top: point.y - stem });
        return { area, stem };
      });
    // `bounds` and `zoom` stand for the camera position that `project` reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, explore, level, zoom, bounds]);

  return (
    <div
      className="absolute inset-0"
      onMouseLeave={() => {
        if (!immersive) map?.cooperativeGestures.enable();
      }}
    >
      <div ref={container} className="size-full" />

      {map &&
        regions.map(({ area, stem }) => (
          <MapMarker key={area.code} map={map} lng={area.center[0]} lat={area.center[1]} anchor="bottom">
            <button
              type="button"
              onClick={() => goTo(area)}
              className="pin-in group flex flex-col items-center"
              aria-label={`${area.name}, ${bn(area.videos)}টি ভিডিও। কাছে গিয়ে দেখুন`}
            >
              <span className="flex items-center gap-2 rounded-full bg-paper py-1 pr-3.5 pl-1 text-forest shadow-lift transition-transform duration-300 group-hover:-translate-y-1">
                <span className="grid h-8 min-w-8 place-items-center rounded-full bg-forest px-2 text-sm font-semibold text-paper">{bn(area.videos)}</span>
                <span className="text-[0.95rem] leading-tight font-semibold whitespace-nowrap">{area.name.replace(" সিটি কর্পোরেশন", " সিটি")}</span>
              </span>
              <span className="w-0.5 bg-forest transition-[height] duration-300" style={{ height: stem }} />
              <span className="size-2 rounded-full bg-forest ring-4 ring-forest/25" />
            </button>
          </MapMarker>
        ))}

      {map &&
        visible.map((item) => {
          const [lng, lat] = item.geometry.coordinates;
          if ("cluster" in item.properties) {
            const { cluster_id: id, videos, point_count: places } = item.properties;
            return (
              <MapMarker key={`cluster-${id}`} map={map} lng={lng} lat={lat} anchor="center">
                <button
                  type="button"
                  onClick={() =>
                    map.easeTo({ center: [lng, lat], zoom: Math.min(clusters.getClusterExpansionZoom(id) + 0.6, 16), duration: calm() ? 0 : 900, essential: true })
                  }
                  className="pin-in grid size-16 place-items-center rounded-full bg-forest/25 transition-transform duration-300 hover:scale-110"
                  aria-label={`${bn(places)}টি জায়গায় ${bn(videos)}টি ভিডিও। কাছে গিয়ে দেখুন`}
                >
                  <span className="grid size-12 place-items-center rounded-full border-2 border-paper bg-forest text-lg font-semibold text-paper shadow-lift">{bn(videos)}</span>
                </button>
              </MapMarker>
            );
          }
          const spot = location(item.properties.id);
          const active = spot.id === selectedId;
          return (
            <MapMarker key={spot.id} map={map} lng={lng} lat={lat} anchor="bottom" raised={active || spot.id === hovered}>
              <button
                type="button"
                onClick={() => select(spot.id)}
                onMouseEnter={() => hasMouse() && hover(spot.id)}
                onMouseLeave={() => hover(null)}
                onFocus={(event) => event.currentTarget.matches(":focus-visible") && hover(spot.id)}
                onBlur={() => hover(null)}
                className="pin-in group flex flex-col items-center"
                aria-label={`${spot.name}, ${bn(spot.videoIds.length)}টি ভিডিও`}
              >
                <span
                  className={`relative rounded-full border-[3px] shadow-lift transition-transform duration-300 group-hover:scale-110 ${active ? "scale-115 border-earth bg-earth" : "border-paper bg-paper"}`}
                >
                  <span className="relative block size-12 overflow-hidden rounded-full">
                    <Cover src={explore.videos.find((video) => video.locationId === spot.id)!.cover} sizes="96px" />
                  </span>
                  {spot.videoIds.length > 1 && (
                    <span className="absolute -top-1.5 -right-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-earth-dark px-1.5 text-xs font-semibold text-white ring-2 ring-paper">
                      {bn(spot.videoIds.length)}
                    </span>
                  )}
                </span>
                <span className={`-mt-px size-0 border-x-[7px] border-t-[10px] border-x-transparent ${active ? "border-t-earth" : "border-t-paper"}`} />
              </button>
            </MapMarker>
          );
        })}

      {map && previewed && (
        <PreviewCard
          key={previewed.id}
          map={map}
          locationId={previewed.id}
          onEnter={() => hover(previewed.id)}
          onLeave={() => hover(null)}
          onOpen={() => {
            setHovered(null);
            select(previewed.id);
          }}
        />
      )}

      {pointer && !hovered && (
        <div className="pointer-events-none absolute z-10 rounded-lg bg-forest-dark px-2.5 py-1 text-sm text-paper" style={{ left: pointer.x + 14, top: pointer.y + 14 }}>
          {pointer.name.split("|")[0]}
          <span className="text-paper/70"> · {region(pointer.name.split("|")[1]) ? `${bn(region(pointer.name.split("|")[1])!.videos)}টি ভিডিও` : "এখনও ভিডিও নেই"}</span>
        </div>
      )}

      {/* Phones zoom with two fingers or by tapping pins, so only the two other controls are kept there. */}
      <div className="absolute right-4 bottom-12 z-10 flex overflow-hidden rounded-2xl bg-paper text-forest shadow-lift sm:right-6 lg:top-1/2 lg:bottom-auto lg:-translate-y-1/2 lg:flex-col">
        <Control label="কাছে আনুন" onClick={() => map?.zoomIn()} desktopOnly>
          <Plus />
        </Control>
        <Control label="দূরে নিন" onClick={() => map?.zoomOut()} desktopOnly>
          <Minus />
        </Control>
        <Control
          label={tilted ? "উপর থেকে দেখুন" : "ত্রিমাত্রিক দেখুন"}
          pressed={tilted}
          onClick={() => map?.easeTo({ pitch: tilted ? 0 : TILT + 6, bearing: tilted ? 0 : -6, duration: calm() ? 0 : 900, essential: true })}
        >
          <Box />
        </Control>
        <Control label={immersive ? "ছোট করুন" : "পুরো পর্দায় দেখুন"} onClick={() => onImmersiveChange(!immersive)}>
          {immersive ? <Minimize2 /> : <Maximize2 />}
        </Control>
      </div>
    </div>
  );
}

function Control({ label, pressed, desktopOnly = false, onClick, children }: { label: string; pressed?: boolean; desktopOnly?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`size-11 place-items-center border-line transition-colors hover:bg-paddy-soft aria-pressed:text-earth-dark lg:not-last:border-b [&_svg]:size-5 ${desktopOnly ? "hidden lg:grid" : "grid"}`}
    >
      {children}
    </button>
  );
}

/** Places React content at a coordinate. MapLibre moves the element, so panning never re-renders it. */
function MapMarker({
  map,
  lng,
  lat,
  anchor,
  raised = false,
  offset,
  children,
}: {
  map: MapLibreMap;
  lng: number;
  lat: number;
  anchor: "bottom" | "top" | "center" | "bottom-left" | "bottom-right" | "top-left" | "top-right";
  raised?: boolean;
  offset?: [number, number];
  children: ReactNode;
}) {
  const [element] = useState(() => document.createElement("div"));
  const markerRef = useRef<Marker | null>(null);
  const [dx, dy] = offset ?? [0, 0];
  useEffect(() => {
    const marker = new Marker({ element, anchor, offset: [dx, dy], opacityWhenCovered: "1" }).setLngLat([lng, lat]).addTo(map);
    // The buttons inside carry their own labels.
    element.removeAttribute("aria-label");
    element.removeAttribute("role");
    element.removeAttribute("tabindex");
    markerRef.current = marker;
    return () => {
      marker.remove();
    };
  }, [map, element, lng, lat, anchor, dx, dy]);
  useEffect(() => {
    if (markerRef.current) markerRef.current.getElement().style.zIndex = raised ? "5" : "";
  }, [raised]);
  return createPortal(children, element);
}

function PreviewCard({
  map,
  locationId,
  onEnter,
  onLeave,
  onOpen,
}: {
  map: MapLibreMap;
  locationId: string;
  onEnter: () => void;
  onLeave: () => void;
  onOpen: () => void;
}) {
  const { location, video, region } = useExplorer();
  const spot = location(locationId);
  const first = video(spot.videoIds[0]);
  // Opens upwards unless the pin is near the top edge, and leans inwards near the sides.
  const [side] = useState(() => {
    const point = map.project([spot.lng, spot.lat]);
    const width = map.getContainer().clientWidth;
    const vertical = point.y < 380 ? ("top" as const) : ("bottom" as const);
    const anchor = point.x < 170 ? (`${vertical}-left` as const) : point.x > width - 230 ? (`${vertical}-right` as const) : vertical;
    return { anchor, dy: vertical === "top" ? 10 : -70 };
  });

  return (
    <MapMarker map={map} lng={spot.lng} lat={spot.lat} anchor={side.anchor} offset={[0, side.dy]} raised>
      <div onMouseEnter={onEnter} onMouseLeave={onLeave} className="card-in w-72 overflow-hidden rounded-2xl bg-paper text-left text-ink shadow-lift">
        <div className="relative aspect-video bg-forest">
          <Cover src={first.cover} sizes="288px" />
        </div>
        <div className="p-4">
          <p className="line-clamp-2 leading-snug font-semibold">{first.title}</p>
          <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-snug text-ink-soft">
            <MapPin className="mt-0.5 size-4 shrink-0 text-earth" />
            <span className="line-clamp-2">
              {spot.name}, {region(spot.upazila)?.name}
            </span>
          </p>
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-ink-soft">{bn(spot.videoIds.length)}টি ভিডিও</span>
            <button type="button" onClick={onOpen} className="inline-flex items-center gap-1.5 rounded-full bg-forest py-1.5 pr-3 pl-3.5 text-sm font-semibold text-paper transition-colors hover:bg-leaf">
              {spot.videoIds.length > 1 ? "সবগুলো দেখুন" : "ভিডিও দেখুন"}
              {spot.videoIds.length > 1 ? <ArrowUpRight className="size-4" /> : <Play className="size-3.5 fill-current" />}
            </button>
          </div>
        </div>
      </div>
    </MapMarker>
  );
}
