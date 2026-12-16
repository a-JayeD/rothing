/**
 * Uploads the website's own pictures and puts them in place.
 *
 *   npm run images:upload -- path/to/folder
 *
 * Looks for img1.jpg and img2.jpg (first screen), img3.jpg (contact section) and rothing.jpg
 * (creator portrait). Files that are missing are skipped, and their place keeps its current picture.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { scriptClient } from "./supabase";

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: npm run images:upload -- path/to/folder");
  process.exit(1);
}
const supabase = scriptClient();

async function upload(name: string): Promise<string | null> {
  const original = await readFile(path.join(folder, name)).catch(() => null);
  if (!original) {
    console.log(`  ${name}: not found, skipped`);
    return null;
  }
  const picture = await sharp(original).rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  // The time in the name keeps browsers from showing an older picture they have stored.
  const file = `site/${path.parse(name).name}-${Date.now().toString(36)}.jpg`;
  const bucket = supabase.storage.from("media");
  const { error } = await bucket.upload(file, picture, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(`${name} was not uploaded: ${error.message}`);
  console.log(`  ${name}: uploaded`);
  return bucket.getPublicUrl(file).data.publicUrl;
}

const heroes = [await upload("img1.jpg"), await upload("img2.jpg")].filter((url) => url !== null);
const background = await upload("img3.jpg");
const portrait = await upload("rothing.jpg");

const rows = [
  ...(heroes.length > 0 ? [{ key: "hero_images", value: heroes }] : []),
  ...(background ? [{ key: "background_image", value: background }] : []),
  ...(portrait ? [{ key: "creator_image", value: portrait }] : []),
];
if (rows.length > 0) {
  const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
  if (error) throw new Error(`The pictures were uploaded but not put in place: ${error.message}`);
  console.log("\nDone. A website that is already online shows them within an hour, or as soon as you save anything in the dashboard.");
}
