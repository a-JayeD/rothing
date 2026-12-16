"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Explore, MapLocation, PublicVideo, Region } from "@/lib/explore";

export type Filter = { district: string; upazila: string; location: string };
export const noFilter: Filter = { district: "", upazila: "", location: "" };

type Explorer = {
  explore: Explore;
  video: (id: string) => PublicVideo;
  location: (id: string) => MapLocation;
  region: (code: string) => Region | undefined;
  /** The pin whose videos are open on the map, and the video shown first. */
  selected: { locationId: string; videoId: string } | null;
  select: (locationId: string, videoId?: string) => void;
  clearSelection: () => void;
  /** Scrolls to the map and opens the place a video was filmed. */
  showOnMap: (video: PublicVideo) => void;
  filter: Filter;
  setFilter: (filter: Filter) => void;
};

const Context = createContext<Explorer | null>(null);

/** Connects the map and the video collection, so choosing something in one can move the other. */
export function ExplorerProvider({ explore, children }: { explore: Explore; children: ReactNode }) {
  const [selected, setSelected] = useState<Explorer["selected"]>(null);
  const [filter, setFilter] = useState(noFilter);

  const lookup = useMemo(() => {
    const videos = new Map(explore.videos.map((video) => [video.id, video]));
    const locations = new Map(explore.locations.map((location) => [location.id, location]));
    const regions = new Map([...explore.districts, ...explore.upazilas].map((region) => [region.code, region]));
    return {
      video: (id: string) => videos.get(id)!,
      location: (id: string) => locations.get(id)!,
      region: (code: string) => regions.get(code),
    };
  }, [explore]);

  const select = useCallback(
    (locationId: string, videoId?: string) => setSelected({ locationId, videoId: videoId ?? lookup.location(locationId).videoIds[0] }),
    [lookup],
  );
  const clearSelection = useCallback(() => setSelected(null), []);
  const showOnMap = useCallback(
    (video: PublicVideo) => {
      select(video.locationId, video.id);
      document.getElementById("map-view")?.scrollIntoView();
    },
    [select],
  );

  const value = useMemo(
    () => ({ explore, ...lookup, selected, select, clearSelection, showOnMap, filter, setFilter }),
    [explore, lookup, selected, select, clearSelection, showOnMap, filter],
  );
  return <Context value={value}>{children}</Context>;
}

export function useExplorer() {
  const explorer = useContext(Context);
  if (!explorer) throw new Error("useExplorer must be used inside ExplorerProvider");
  return explorer;
}
