import { browserClient } from "./supabase/browser";
import { MEDIA_BUCKET } from "./supabase/config";

/** Its message is written for the admin and can be shown as it is. */
export class UploadError extends Error {}

const MAX_SIDE = 2400;

/** Shrinks a photo in the browser, so a 12 MB camera file uploads quickly and never slows the site. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new UploadError("This picture could not be opened. Please use a JPG, PNG or WebP file.");
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) throw new UploadError("This picture could not be prepared. Please try another one.");
  return blob;
}

/**
 * Uploads to Supabase Storage as the signed-in admin and returns the public address. Every upload gets
 * its own name, so visitors never see an old picture from a cache after it has been replaced.
 */
export async function uploadImage(file: File, folder: "site" | "covers"): Promise<string> {
  const blob = await shrink(file);
  const base = file.name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "image";
  const path = `${folder}/${base}-${Date.now().toString(36)}.jpg`;
  const bucket = browserClient().storage.from(MEDIA_BUCKET);
  const { error } = await bucket.upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new UploadError("The upload did not go through. Check your connection and that you are still signed in.");
  return bucket.getPublicUrl(path).data.publicUrl;
}
