"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { downloadCover, isFacebookHost, resolveFacebookVideo } from "@/lib/facebook";
import { LinkError, parseLink } from "@/lib/follow";
import { mergeSettings } from "@/lib/data";
import { isMapsHost } from "@/lib/maps-link";
import { defaultTitle, describePin, placeFromMapsLink } from "@/lib/place";
import type { Settings } from "@/lib/settings";
import { isConfigured, MEDIA_BUCKET, mediaPath } from "@/lib/supabase/config";
import { authClient, requireAdmin } from "@/lib/supabase/server";
import type { LatLng, Place, Video } from "@/lib/types";

export type Result = { ok: true } | { ok: false; error: string };
export type SaveVideoResult =
  | { status: "saved"; id: string; title: string; place: string; coverMissing: boolean }
  | { status: "error"; error: string }
  /** The map link had no exact pin, so the admin has to point at the spot. */
  | { status: "pin"; reason: string; guess: LatLng | null };

type AdminClient = Awaited<ReturnType<typeof requireAdmin>>["supabase"];

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function refreshSite() {
  revalidatePath("/");
  revalidatePath("/admin", "layout");
}

// ---- Signing in ----------------------------------------------------------------------------------

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  if (!isConfigured) return "Supabase is not connected yet.";
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: field(form, "email"), password: String(form.get("password") ?? "") });
  if (error) return error.status === 400 ? "That email and password do not match." : "Could not sign in right now. Please try again.";
  if (data.user.app_metadata?.role !== "admin") {
    await supabase.auth.signOut();
    return "This account is not allowed to manage the website.";
  }
  redirect("/admin");
}

export async function signOut() {
  if (isConfigured) await (await authClient()).auth.signOut();
  redirect("/admin/login");
}

// ---- Videos --------------------------------------------------------------------------------------

async function storeCover(supabase: AdminClient, coverUrl: string | null): Promise<string | null> {
  const cover = coverUrl ? await downloadCover(coverUrl) : null;
  if (!cover) return null;
  const path = `covers/${randomUUID()}.${cover.type.split("/")[1].replace("jpeg", "jpg")}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, cover.bytes, { contentType: cover.type, cacheControl: "31536000" });
  return error ? null : supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

async function removeCover(supabase: AdminClient, url: string | null) {
  const path = mediaPath(url);
  if (path?.startsWith("covers/")) await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}

/** Adds a video (id is null) or updates one. Only the two links are required; the rest is worked out. */
export async function saveVideo(id: string | null, form: FormData): Promise<SaveVideoResult> {
  const { supabase } = await requireAdmin();
  const fail = (error: string): SaveVideoResult => ({ status: "error", error });

  const videoUrl = field(form, "video_url");
  const mapsUrl = field(form, "maps_url");
  const title = field(form, "title");
  const description = field(form, "description");
  const filmedAt = field(form, "filmed_at");
  const uploadedCover = field(form, "thumbnail_url");
  if (!videoUrl || !mapsUrl) return fail("Both links are needed: the video and the place.");
  if (title.length > 200) return fail("The title is too long. Please keep it under 200 characters.");
  if (description.length > 5000) return fail("The description is too long. Please keep it under 5,000 characters.");
  if (filmedAt && (!/^\d{4}-\d{2}-\d{2}$/.test(filmedAt) || Number.isNaN(Date.parse(filmedAt)))) return fail("The filming date is not valid.");
  if (uploadedCover && !mediaPath(uploadedCover)?.startsWith("covers/")) return fail("The cover picture did not upload correctly. Please choose it again.");

  let existing: Video | null = null;
  if (id !== null) {
    if (!UUID.test(id)) return fail("This video no longer exists.");
    const { data } = await supabase.from("videos").select("*").eq("id", id).maybeSingle();
    if (!data) return fail("This video no longer exists.");
    existing = data;
  }

  let videoLink: string;
  let mapsLink: string;
  try {
    videoLink = parseLink(videoUrl, isFacebookHost, "The video link does not look like a Facebook link.").href;
    mapsLink = parseLink(mapsUrl, isMapsHost, "The place link does not look like a Google Maps link.").href;
  } catch (error) {
    if (error instanceof LinkError) return fail(error.message);
    throw error;
  }

  // ---- Where ----
  let place: Place | null = null;
  const typedPlace = field(form, "location_name").slice(0, 200);
  const sameLink = existing?.maps_url === mapsUrl;
  // A new link brings its own name, unless the admin typed a different one at the same time.
  const placeName = sameLink || typedPlace !== existing?.location_name ? typedPlace : "";
  const pin = { latitude: Number(field(form, "pin_lat") || NaN), longitude: Number(field(form, "pin_lng") || NaN) };
  if (Number.isFinite(pin.latitude) && Number.isFinite(pin.longitude)) {
    try {
      place = await describePin(pin, placeName || null);
    } catch (error) {
      if (!(error instanceof LinkError)) throw error;
      return { status: "pin", reason: `${error.message} Please move the pin.`, guess: pin };
    }
  } else if (!sameLink || existing?.needs_location_check) {
    const found = await placeFromMapsLink(mapsUrl);
    if (!found.ok) return { status: "pin", reason: found.reason, guess: found.guess };
    place = placeName ? { ...found.place, location_name: placeName } : found.place;
  }

  // ---- What ----
  const newVideo = !existing || existing.video_url !== videoUrl;
  const facebook = newVideo ? await resolveFacebookVideo(videoLink) : null;
  const fetchedCover = facebook && !uploadedCover ? await storeCover(supabase, facebook.coverUrl) : null;
  const cover = uploadedCover || fetchedCover || existing?.thumbnail_url || null;

  const row = {
    title: title || facebook?.title || existing?.title || defaultTitle(place),
    description: description || null,
    video_url: videoUrl.startsWith("https://") ? videoUrl : videoLink,
    embed_url: facebook ? facebook.embedUrl : (existing?.embed_url ?? null),
    maps_url: mapsUrl.startsWith("https://") ? mapsUrl : mapsLink,
    filmed_at: filmedAt || null,
    thumbnail_url: cover,
    is_published: form.get("is_published") !== "off",
    ...(place ? { ...place, needs_location_check: false } : typedPlace && { location_name: typedPlace }),
  };
  const query = existing ? supabase.from("videos").update(row).eq("id", existing.id) : supabase.from("videos").insert(row);
  const { data: saved, error } = await query.select("id, title, location_name").single();
  if (error) {
    await removeCover(supabase, fetchedCover);
    return fail("The video could not be saved. Please try again.");
  }
  if (existing?.thumbnail_url && existing.thumbnail_url !== cover) await removeCover(supabase, existing.thumbnail_url);
  refreshSite();
  return { status: "saved", id: saved.id, title: saved.title, place: saved.location_name ?? "", coverMissing: !cover };
}

export async function setPublished(id: string, published: boolean): Promise<Result> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("videos").update({ is_published: published }).eq("id", id).select("id");
  if (error || data.length === 0) return { ok: false, error: "The change was not saved. Please try again." };
  refreshSite();
  return { ok: true };
}

export async function deleteVideo(id: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("videos").delete().eq("id", id).select("thumbnail_url");
  if (error || data.length === 0) return { ok: false, error: "The video was not deleted. Please try again." };
  await removeCover(supabase, data[0].thumbnail_url);
  refreshSite();
  return { ok: true };
}

// ---- Text, links and images ----------------------------------------------------------------------

async function storeSettings(supabase: AdminClient, values: Partial<Settings>): Promise<Result> {
  const rows = Object.entries(values).map(([key, value]) => ({ key, value }));
  const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
  if (error) return { ok: false, error: "The changes were not saved. Please try again." };
  refreshSite();
  return { ok: true };
}

const TEXT_LIMITS = { brand_name: 60, tagline: 160, hero_heading: 160, hero_text: 400, about_text: 4000 } as const;

export async function saveSettings(form: FormData): Promise<Result> {
  const { supabase } = await requireAdmin();
  const values: Partial<Settings> = {};

  for (const [key, limit] of Object.entries(TEXT_LIMITS) as [keyof typeof TEXT_LIMITS, number][]) {
    const value = field(form, key).replace(/\r\n/g, "\n");
    if (!value) return { ok: false, error: "The brand name and the website texts cannot be empty." };
    if (value.length > limit) return { ok: false, error: `One of the texts is too long (the limit there is ${limit} characters).` };
    values[key] = value;
  }
  for (const [key, host] of [["facebook_url", "facebook.com"], ["youtube_url", "youtube.com"], ["instagram_url", "instagram.com"]] as const) {
    const value = field(form, key);
    const url = value && URL.canParse(value) ? new URL(value) : null;
    if (value && (url?.protocol !== "https:" || !(url.hostname === host || url.hostname.endsWith(`.${host}`)))) {
      return { ok: false, error: `The ${host.split(".")[0]} address should start with https://www.${host}/` };
    }
    values[key] = value;
  }
  const email = field(form, "email");
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return { ok: false, error: "The email address is not valid." };
  values.email = email;

  return storeSettings(supabase, values);
}

async function currentSettings(supabase: AdminClient): Promise<Settings> {
  const { data, error } = await supabase.from("site_settings").select("key, value");
  if (error) throw new Error(error.message);
  return mergeSettings(data);
}

export async function saveImageChoices(choices: Partial<Pick<Settings, "hero_images" | "creator_image" | "background_image">>): Promise<Result> {
  const { supabase } = await requireAdmin();
  const current = await currentSettings(supabase);
  const alreadyUsed = new Set([...current.hero_images, current.creator_image, current.background_image]);
  const allowed = (url: unknown): url is string => typeof url === "string" && (alreadyUsed.has(url) || Boolean(mediaPath(url)?.startsWith("site/")));

  const values: Partial<Settings> = {};
  if (choices.hero_images) {
    if (!Array.isArray(choices.hero_images) || !choices.hero_images.every(allowed)) return { ok: false, error: "One of the images could not be used." };
    if (choices.hero_images.length === 0) return { ok: false, error: "The first screen needs at least one image." };
    values.hero_images = [...new Set(choices.hero_images)];
  }
  for (const key of ["creator_image", "background_image"] as const) {
    if (choices[key] === undefined) continue;
    if (!allowed(choices[key])) return { ok: false, error: "That image could not be used." };
    values[key] = choices[key];
  }
  return Object.keys(values).length > 0 ? storeSettings(supabase, values) : { ok: true };
}

export async function deleteImage(url: string): Promise<Result> {
  const { supabase } = await requireAdmin();
  const path = mediaPath(url);
  if (!path?.startsWith("site/")) return { ok: false, error: "This image cannot be deleted." };
  const current = await currentSettings(supabase);
  if ([...current.hero_images, current.creator_image, current.background_image].includes(url)) {
    return { ok: false, error: "This image is in use. Choose another one for its place first." };
  }
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  if (error || data.length === 0) return { ok: false, error: "The image was not deleted. Please try again." };
  refreshSite();
  return { ok: true };
}
