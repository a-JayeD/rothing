"use client";

import { useEffect, useRef } from "react";
import { createMapStyle } from "@/components/map/map-style";
import { AttributionControl, MapLibreMap, Marker, NavigationControl } from "@/components/map/maplibre";
import type { LatLng } from "@/lib/types";

/** A map with one pin that can be dragged, or placed with a click. Reports where the pin is. */
export default function PinPicker({ start, onMove }: { start: LatLng | null; onMove: (pin: LatLng) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const report = useRef(onMove);
  useEffect(() => {
    report.current = onMove;
  }, [onMove]);

  useEffect(() => {
    const map = new MapLibreMap({
      container: container.current!,
      style: createMapStyle({ origin: window.location.origin, districts: [], terrain: false }),
      center: start ? [start.longitude, start.latitude] : [90.35, 23.75],
      zoom: start ? 12.5 : 6,
      minZoom: 5,
      maxZoom: 18,
      maxBounds: [[84, 18], [97, 29]],
      dragRotate: false,
      attributionControl: false,
    });
    map.touchZoomRotate.disableRotation();
    map.addControl(new AttributionControl({ compact: true }), "bottom-left");
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");

    const marker = new Marker({ draggable: true, color: "#234b35", scale: 1.25 });
    const tell = () => {
      const { lat, lng } = marker.getLngLat();
      report.current({ latitude: lat, longitude: lng });
    };
    if (start) marker.setLngLat([start.longitude, start.latitude]).addTo(map);
    marker.on("dragend", tell);
    map.on("click", (event) => {
      marker.setLngLat(event.lngLat).addTo(map);
      tell();
    });
    return () => map.remove();
  }, [start]);

  return <div ref={container} className="size-full" />;
}
