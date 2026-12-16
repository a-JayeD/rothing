import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { buildExplore, type Explore } from "./explore";
import { loadRegions } from "./regions";
import { defaultSettings, settingKeys, type Settings } from "./settings";
import { isConfigured } from "./supabase/config";
import { allRows } from "./supabase/rows";
import { publicClient } from "./supabase/server";
import type { Video } from "./types";

/** Before Supabase is connected the site shows the supplied video list, looked up ahead of time. */
async function previewVideos(): Promise<Video[]> {
  return JSON.parse(await readFile(path.join(process.cwd(), "data", "preview-videos.json"), "utf8"));
}

async function publishedVideos(): Promise<Video[]> {
  if (!isConfigured) return previewVideos();
  const supabase = publicClient();
  // A failure throws, which keeps the last good copy of the page online instead of an empty one.
  return allRows<Video>((from, to) =>
    supabase.from("videos").select("*").eq("is_published", true).eq("needs_location_check", false).order("created_at", { ascending: false }).order("id").range(from, to),
  );
}

export const getExplore = cache(async (): Promise<Explore> => {
  const [videos, regions] = await Promise.all([publishedVideos(), loadRegions()]);
  return buildExplore(videos, regions);
});

/** Merges stored rows over the defaults, ignoring anything of the wrong shape. */
export function mergeSettings(rows: { key: string; value: unknown }[]): Settings {
  const settings: Record<string, unknown> = { ...defaultSettings };
  for (const { key, value } of rows) {
    if (!settingKeys.includes(key as keyof Settings)) continue;
    const valid =
      key === "hero_images" ? Array.isArray(value) && value.length > 0 && value.every((v) => typeof v === "string") : typeof value === "string";
    if (valid) settings[key] = value;
  }
  return settings as Settings;
}

export const getSettings = cache(async (): Promise<Settings> => {
  if (!isConfigured) return defaultSettings;
  const { data, error } = await publicClient().from("site_settings").select("key, value");
  if (error) throw new Error(`Could not read website settings from Supabase: ${error.message}`);
  return mergeSettings(data);
});
