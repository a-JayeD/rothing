export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
/** Publishable (or legacy "anon") key. Safe in the browser: Row Level Security decides what it can do. */
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const isConfigured = Boolean(supabaseUrl && supabaseKey);

export const MEDIA_BUCKET = "media";
export const mediaUrlPrefix = `${supabaseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/`;

/** Path inside the bucket for a stored image address, or null if the image lives elsewhere. */
export function mediaPath(url: string | null): string | null {
  return isConfigured && url?.startsWith(mediaUrlPrefix) ? decodeURIComponent(url.slice(mediaUrlPrefix.length)) : null;
}
