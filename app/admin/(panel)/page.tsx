import Image from "next/image";
import Link from "next/link";
import { PageTitle } from "@/components/admin/page-title";
import { Cover } from "@/components/cover";
import { allVideos, publicCounts, storedSettings } from "@/lib/admin-data";

export default async function DashboardPage() {
  const [videos, settings] = await Promise.all([allVideos(), storedSettings()]);
  const counts = await publicCounts(videos);
  const lost = videos.filter((video) => video.needs_location_check).length;

  return (
    <>
      <PageTitle title="Dashboard" add />
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-1">
          {[
            { label: "Published videos", value: counts.videos },
            { label: "Locations on the map", value: counts.locations },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse justify-center bg-cream px-5 py-6 sm:px-7">
              <dt className="text-ink-soft">{label}</dt>
              <dd className="text-4xl font-bold tracking-tight text-forest tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <Link href="/admin/images" className="group relative block aspect-video overflow-hidden rounded-2xl bg-cream">
          <Image src={settings.hero_images[0]} alt="Main picture on the first screen" fill sizes="(min-width: 1024px) 36rem, 100vw" preload className="object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.02]" />
          <span className="absolute bottom-3 left-3 rounded-full bg-paper px-4 py-1.5 text-sm font-semibold text-forest">Main picture · change</span>
        </Link>
      </div>

      {lost > 0 && (
        <Link href="/admin/videos" className="mt-5 block rounded-2xl bg-[#f8e7e2] px-5 py-4 font-semibold text-danger sm:px-7">
          {lost === 1 ? "1 video needs a location before it can be shown." : `${lost} videos need a location before they can be shown.`}
        </Link>
      )}

      <section className="mt-12">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-semibold">Recently added</h2>
          {videos.length > 0 && (
            <Link href="/admin/videos" className="font-semibold text-leaf underline-offset-4 hover:underline">
              All videos
            </Link>
          )}
        </div>
        {videos.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line px-6 py-14 text-center text-ink-soft">No videos yet. A Facebook link and a Google Maps link are enough to add one.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
            {videos.slice(0, 5).map((video) => (
              <li key={video.id}>
                <Link href={`/admin/videos/${video.id}`} className="group block">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-cream">
                    <Cover src={video.thumbnail_url} sizes="(min-width: 1024px) 12rem, 50vw" className="transition-transform duration-700 ease-out-soft group-hover:scale-[1.03]" />
                    {!video.is_published && <span className="absolute top-2 left-2 rounded-full bg-paper px-2.5 py-0.5 text-xs font-semibold">Draft</span>}
                  </div>
                  <p className="mt-2 line-clamp-2 leading-snug font-semibold group-hover:text-leaf">{video.title}</p>
                  <p className="truncate text-sm text-ink-soft">{video.needs_location_check ? "Needs a location" : `${video.upazila}, ${video.district}`}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
