-- RoThing database. Run this once in the Supabase SQL Editor. It is safe to run again.

-- ---------------------------------------------------------------------------
-- Who is an administrator
-- `app_metadata` can only be changed with the project's secret key or from the
-- dashboard, so nobody can make themselves an admin by signing up.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

-- ---------------------------------------------------------------------------
-- Videos
-- ---------------------------------------------------------------------------
create table if not exists public.videos (
  id                   uuid primary key default gen_random_uuid(),
  title                text not null check (char_length(title) between 1 and 200),
  description          text check (char_length(description) <= 5000),
  video_url            text not null check (video_url ~ '^https://'),
  embed_url            text check (embed_url ~ '^https://www\.facebook\.com/'),
  maps_url             text not null check (maps_url ~ '^https://'),
  latitude             numeric(9, 6) check (latitude between -90 and 90),
  longitude            numeric(9, 6) check (longitude between -180 and 180),
  location_name        text check (char_length(location_name) <= 200),
  division             text,
  district             text,
  upazila              text,
  thumbnail_url        text,
  filmed_at            date,
  is_published         boolean not null default true,
  needs_location_check boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  -- A video without a confirmed position can be stored, but never as a finished record.
  constraint location_is_known_or_flagged check (
    needs_location_check
    or (latitude is not null and longitude is not null and district is not null and upazila is not null)
  )
);

create index if not exists videos_public_idx
  on public.videos (created_at desc)
  where is_published and not needs_location_check;

-- ---------------------------------------------------------------------------
-- Website text, links and image choices
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  id         bigint generated always as identity primary key,
  key        text not null unique,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists videos_touch on public.videos;
create trigger videos_touch before update on public.videos
  for each row execute function public.touch_updated_at();

drop trigger if exists site_settings_touch on public.site_settings;
create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: visitors read published rows, only the admin can write
-- ---------------------------------------------------------------------------
alter table public.videos enable row level security;
alter table public.site_settings enable row level security;

revoke all on public.videos, public.site_settings from anon, authenticated;
grant select on public.videos, public.site_settings to anon, authenticated;
grant insert, update, delete on public.videos, public.site_settings to authenticated;
grant all on public.videos, public.site_settings to service_role;

drop policy if exists "Anyone can read published videos" on public.videos;
create policy "Anyone can read published videos" on public.videos
  for select to anon, authenticated
  using (is_published and not needs_location_check);

drop policy if exists "Admin manages videos" on public.videos;
create policy "Admin manages videos" on public.videos
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Anyone can read public settings" on public.site_settings;
create policy "Anyone can read public settings" on public.site_settings
  for select to anon, authenticated
  using (key in (
    'brand_name', 'tagline', 'hero_heading', 'hero_text', 'about_text',
    'facebook_url', 'youtube_url', 'instagram_url', 'email',
    'hero_images', 'creator_image', 'background_image'
  ));

drop policy if exists "Admin manages settings" on public.site_settings;
create policy "Admin manages settings" on public.site_settings
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- Image storage: files are public to view, only the admin can change them
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admin reads media" on storage.objects;
create policy "Admin reads media" on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

drop policy if exists "Admin uploads media" on storage.objects;
create policy "Admin uploads media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));

drop policy if exists "Admin replaces media" on storage.objects;
create policy "Admin replaces media" on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

drop policy if exists "Admin deletes media" on storage.objects;
create policy "Admin deletes media" on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
