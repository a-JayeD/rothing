import "server-only";
import { mergeSettings } from "./data";
import { buildExplore } from "./explore";
import { loadRegions } from "./regions";
import type { Settings } from "./settings";
import { MEDIA_BUCKET } from "./supabase/config";
import { allRows } from "./supabase/rows";
import { requireAdmin } from "./supabase/server";
import type { Video } from "./types";

/** Every video, drafts included, newest first. */
export async function allVideos(): Promise<Video[]> {
  const { supabase } = await requireAdmin();
  return allRows<Video>((from, to) => supabase.from("videos").select("*").order("created_at", { ascending: false }).order("id").range(from, to));
}

/** The numbers a visitor sees, worked out the same way as on the public page. */
export async function publicCounts(videos: Video[]) {
  const visible = videos.filter((video) => video.is_published && !video.needs_location_check);
  const explore = buildExplore(visible, await loadRegions());
  return { videos: explore.videos.length, locations: explore.locations.length };
}

export async function storedSettings(): Promise<Settings> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("site_settings").select("key, value");
  if (error) throw new Error(error.message);
  return mergeSettings(data);
}

export async function uploadedImages() {
  const { supabase } = await requireAdmin();
  const bucket = supabase.storage.from(MEDIA_BUCKET);
  const { data, error } = await bucket.list("site", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
  if (error) throw new Error(error.message);
  // Folders and the placeholder file Supabase creates have no image type.
  return data
    .filter((file) => String(file.metadata?.mimetype ?? "").startsWith("image/"))
    .map((file) => ({ name: file.name, url: bucket.getPublicUrl(`site/${file.name}`).data.publicUrl }));
}
