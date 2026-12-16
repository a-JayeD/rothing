/**
 * Adds every video in a text file to the database.
 *
 *   npm run videos:import -- rothing.txt
 *
 * Safe to run again: entries already in the database are skipped. Two entries that share a place, or
 * are even identical, are both kept. An entry whose position cannot be worked out is saved but marked
 * as needing a location check, and stays off the website until you place its pin in the dashboard.
 *
 *   npm run videos:preview -- rothing.txt
 *
 * does the same lookups but writes data/preview-videos.json, which the website shows until Supabase
 * is connected.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { downloadCover, resolveFacebookVideo } from "../lib/facebook";
import { defaultTitle, placeFromMapsLink } from "../lib/place";
import { allRows } from "../lib/supabase/rows";
import type { Video } from "../lib/types";
import { parseVideoList } from "../lib/video-list";
import { scriptClient } from "./supabase";

type NewVideo = Omit<Video, "id" | "created_at" | "updated_at">;

const args = process.argv.slice(2);
const preview = args.includes("--preview");
const file = args.find((arg) => !arg.startsWith("--"));
if (!file) {
  console.error("Usage: npm run videos:import -- <file.txt>");
  process.exit(1);
}

const entries = parseVideoList(readFileSync(file, "utf8"));
console.log(`${entries.length} entries in ${file}`);

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const extension = (type: string) => type.split("/")[1].replace("jpeg", "jpg");

async function resolve(videoUrl: string, mapsUrl: string) {
  const [video, location] = await Promise.all([resolveFacebookVideo(videoUrl), placeFromMapsLink(mapsUrl)]);
  const place = location.ok ? location.place : null;
  const row: NewVideo = {
    title: video.title ?? defaultTitle(place),
    description: null,
    video_url: videoUrl,
    embed_url: video.embedUrl,
    maps_url: mapsUrl,
    latitude: place?.latitude ?? null,
    longitude: place?.longitude ?? null,
    location_name: place?.location_name ?? null,
    division: place?.division ?? null,
    district: place?.district ?? null,
    upazila: place?.upazila ?? null,
    thumbnail_url: null,
    filmed_at: null,
    is_published: true,
    needs_location_check: !place,
  };
  const cover = video.coverUrl ? await downloadCover(video.coverUrl) : null;
  return { row, cover, problem: location.ok ? null : location.reason };
}

const summary = { added: 0, skipped: 0, check: [] as string[], failed: [] as string[] };
const supabase = preview ? null : scriptClient();

// How many copies of each pair are already stored, so re-running never adds them twice.
const stored = new Map<string, number>();
const keyOf = (videoUrl: string, mapsUrl: string) => `${videoUrl} ${mapsUrl}`;
if (supabase) {
  const rows = await allRows<Pick<Video, "video_url" | "maps_url">>((from, to) => supabase.from("videos").select("video_url, maps_url").order("id").range(from, to));
  for (const row of rows) {
    const key = keyOf(row.video_url, row.maps_url);
    stored.set(key, (stored.get(key) ?? 0) + 1);
  }
}

const previewRows: Video[] = [];
if (preview) {
  rmSync("public/preview", { recursive: true, force: true });
  mkdirSync("public/preview", { recursive: true });
}

for (const [index, entry] of entries.entries()) {
  if (!entry.videoUrl || !entry.mapsUrl) {
    summary.failed.push(`${entry.label}: needs both a video link and a map link`);
    continue;
  }
  const key = keyOf(entry.videoUrl, entry.mapsUrl);
  if (stored.get(key)) {
    stored.set(key, stored.get(key)! - 1);
    summary.skipped++;
    continue;
  }

  const { row, cover, problem } = await resolve(entry.videoUrl, entry.mapsUrl);
  if (problem) summary.check.push(`${entry.label}: ${problem}`);
  // Keep the file's order: the first entry is treated as the newest.
  const createdAt = new Date(Date.now() - index * 60_000).toISOString();

  if (supabase) {
    let coverPath: string | null = null;
    if (cover) {
      coverPath = `covers/${randomUUID()}.${extension(cover.type)}`;
      const upload = await supabase.storage.from("media").upload(coverPath, cover.bytes, { contentType: cover.type, cacheControl: "31536000" });
      if (upload.error) {
        console.warn(`  ${entry.label}: cover not saved (${upload.error.message})`);
        coverPath = null;
      }
    }
    row.thumbnail_url = coverPath && supabase.storage.from("media").getPublicUrl(coverPath).data.publicUrl;
    const { error } = await supabase.from("videos").insert({ ...row, created_at: createdAt });
    if (error) {
      summary.failed.push(`${entry.label}: ${error.message}`);
      continue;
    }
  } else {
    const id = randomUUID();
    if (cover) {
      row.thumbnail_url = `/preview/${index + 1}.${extension(cover.type)}`;
      writeFileSync(`public${row.thumbnail_url}`, Buffer.from(cover.bytes));
    }
    previewRows.push({ id, ...row, created_at: createdAt, updated_at: createdAt });
  }
  summary.added++;
  console.log(`  ${entry.label}: ${row.title} — ${row.upazila ? `${row.upazila}, ${row.district}` : "location needed"}`);
  await pause(1200);
}

if (preview) writeFileSync("data/preview-videos.json", JSON.stringify(previewRows, null, 2) + "\n");

console.log(`\nAdded ${summary.added}, already there ${summary.skipped}, failed ${summary.failed.length}`);
if (summary.check.length) console.log(`\nNeed a location check in the dashboard:\n  ${summary.check.join("\n  ")}`);
if (summary.failed.length) {
  console.log(`\nNot added:\n  ${summary.failed.join("\n  ")}`);
  process.exitCode = 1;
}
