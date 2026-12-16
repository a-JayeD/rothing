/** One row of the `videos` table. */
export type Video = {
  id: string;
  title: string;
  description: string | null;
  /** The link exactly as the admin entered it. */
  video_url: string;
  /** Canonical Facebook URL used by the official player. Null when it could not be worked out. */
  embed_url: string | null;
  maps_url: string;
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  thumbnail_url: string | null;
  filmed_at: string | null;
  is_published: boolean;
  /** True when the map link gave no exact pin. Such a row is never shown publicly. */
  needs_location_check: boolean;
  created_at: string;
  updated_at: string;
};

export type LatLng = { latitude: number; longitude: number };

export type Place = LatLng & {
  location_name: string;
  division: string;
  district: string;
  upazila: string;
};
