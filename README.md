# RoThing

The RoThing website: a 3D map of Bangladesh that holds every RoThing video at the place it was filmed, and a private dashboard for adding more.

Built with Next.js, MapLibre and Supabase. Runs on Vercel.

## Try it

```
npm install
npm run dev
```

Open http://localhost:3000. Until Supabase is connected, the site shows the videos from `rothing.txt` as a preview and the dashboard is switched off.

## Set it up

### 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it. Running it again later is safe.
3. Open **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**. Visitors never need an account.

### 2. Add the keys

Copy `.env.example` to `.env.local` and fill it in. The keys are under **Project Settings → API Keys**.

| Name | Where it is used |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Website and scripts |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Website. Safe to be public |
| `NEXT_PUBLIC_SITE_URL` | Website: search engines and link previews |
| `SUPABASE_SECRET_KEY` | **Only the scripts on your own computer.** Never add it to Vercel, and never share it |

### 3. Create your account and fill the site

```
npm run admin:create -- you@example.com
npm run videos:import -- rothing.txt
npm run images:upload -- path/to/folder
```

- `admin:create` asks for a password. Run it again to change a forgotten one.
- `videos:import` looks up each place, title and cover. Running it again skips what is already there. Anything without an exact location is kept hidden and listed for you.
- `images:upload` looks for `img1.jpg` and `img2.jpg` (first screen), `img3.jpg` (contact section) and `rothing.jpg` (portrait). You can also do this in the dashboard.

Restart `npm run dev`, then sign in at `/admin`.

### 4. Put it online

1. Push the project to GitHub and import it at [vercel.com](https://vercel.com).
2. Add the three `NEXT_PUBLIC_…` values from the table. Leave `SUPABASE_SECRET_KEY` out.
3. Deploy.

Changes made in the dashboard appear straight away. Changes made by a script appear within an hour.

## Adding a video

In the dashboard choose **Add new video** and paste the Facebook link and the Google Maps link. District, upazila, title and cover are found for you.

Some Google Maps links hold only a place name or a view of an area, with no exact pin. The dashboard then opens a map and asks you to point at the spot. Nothing is saved with a guessed position.

If Facebook does not share a title or cover, the place name and a drawn cover are used until you add your own.

## How it fits together

| Folder | What is in it |
| --- | --- |
| `app/(site)` | The public page |
| `app/admin` | Login, dashboard and `actions.ts`, which holds every change an admin can make |
| `components/map` | The map, its style, and the location panel |
| `lib` | Reading links, finding districts, loading data |
| `supabase/schema.sql` | Tables, access rules and image storage |
| `scripts` | Setup scripts and the two that prepare map files |
| `public/geo`, `data/geo` | Prepared borders, rivers and relief |

There are two tables, `videos` and `site_settings`. Every number on the site is counted from `videos`.

**Who can change things.** An account counts as admin only if `app_metadata.role` is `admin`, which needs the secret key to set. Every admin page and action checks it on the server, and the database rules check it again. `npm test` runs those rules in an in-memory Postgres as a visitor, as an ordinary account, as an account pretending to be admin, and as the admin.

## Checks

```
npm test
npm run typecheck
npm run lint
npm run build
```

## Map data and pictures

- Borders: Bangladesh Bureau of Statistics, published by [OCHA](https://data.humdata.org/dataset/cod-ab-bgd). `npm run geo:build` prepares them again.
- Relief: [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/). `npm run geo:relief` prepares it again.
- Roads, rivers and place names: OpenStreetMap, through [OpenFreeMap](https://openfreemap.org).
- Fonts: Hind Siliguri, Tiro Bangla and Manrope, under the Open Font License (`app/fonts/OFL.txt`).
- The `standin-…` pictures are temporary. Three are from Wikimedia Commons under CC BY-SA 4.0, and their credit shows in the footer for as long as they are used. The portrait is a still from a RoThing video cover.
