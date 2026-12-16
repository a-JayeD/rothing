"use client";

import { MapPin, Play, RotateCcw, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { Cover } from "@/components/cover";
import { noFilter, useExplorer } from "@/components/explorer";
import { VideoPlayer } from "@/components/video-player";
import type { PublicVideo } from "@/lib/explore";
import { bn } from "@/lib/format";

const PAGE = 9;

export function Videos() {
  const { explore, region, filter, setFilter, showOnMap } = useExplorer();
  const [limit, setLimit] = useState(PAGE);
  const [playing, setPlaying] = useState<PublicVideo | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  const matches = useMemo(
    () =>
      explore.videos.filter(
        (video) =>
          (!filter.district || video.district === filter.district) && (!filter.upazila || video.upazila === filter.upazila) && (!filter.location || video.locationId === filter.location),
      ),
    [explore, filter],
  );
  const upazilas = explore.upazilas.filter((upazila) => !filter.district || upazila.parent === filter.district);
  const locations = explore.locations
    .filter((spot) => (!filter.district || spot.district === filter.district) && (!filter.upazila || spot.upazila === filter.upazila))
    .toSorted((a, b) => a.name.localeCompare(b.name, "bn"));
  const filtered = Boolean(filter.district || filter.upazila || filter.location);

  const change = (next: typeof filter) => {
    setFilter(next);
    setLimit(PAGE);
  };
  const play = (video: PublicVideo) => {
    setPlaying(video);
    dialog.current?.showModal();
  };

  return (
    <section id="videos" aria-labelledby="videos-heading" className="bg-paper py-20 lg:py-28">
      <div className="shell">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h2 id="videos-heading" className="display text-[clamp(2.1rem,4vw,3.5rem)] text-forest">
              সব ভিডিও
            </h2>
            <p className="mt-2 text-lg text-ink-soft" aria-live="polite">
              {filtered ? `${bn(matches.length)}টি ভিডিও পাওয়া গেছে` : `${bn(explore.locations.length)}টি জায়গা থেকে ${bn(explore.videos.length)}টি গল্প`}
            </p>
          </div>
          {explore.videos.length > 0 && (
            <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto sm:flex-wrap sm:items-end">
              <Select label="জেলা" all="সব জেলা" value={filter.district} onChange={(district) => change({ ...noFilter, district })} options={explore.districts.map((d) => [d.code, `${d.name} (${bn(d.videos)})`])} />
              <Select
                label="উপজেলা"
                all="সব উপজেলা"
                value={filter.upazila}
                onChange={(upazila) => change({ district: upazila ? (region(upazila)?.parent ?? "") : filter.district, upazila, location: "" })}
                options={upazilas.map((u) => [u.code, `${u.name} (${bn(u.videos)})`])}
              />
              <Select label="জায়গা" all="সব জায়গা" value={filter.location} onChange={(location) => change({ ...filter, location })} options={locations.map((spot) => [spot.id, spot.name])} wide />
              {filtered && (
                <button type="button" onClick={() => change(noFilter)} className="inline-flex min-h-12 items-center gap-2 px-2 font-semibold text-leaf underline-offset-4 hover:underline">
                  <RotateCcw className="size-4" /> মুছে দিন
                </button>
              )}
            </div>
          )}
        </div>

        {matches.length === 0 ? (
          <div className="mt-12 rounded-3xl bg-cream px-6 py-16 text-center">
            <p className="text-xl font-semibold text-forest">{explore.videos.length === 0 ? "প্রথম ভিডিওটি শিগগিরই আসছে।" : "এই জায়গার কোনো ভিডিও পাওয়া যায়নি।"}</p>
            {filtered && (
              <button type="button" onClick={() => change(noFilter)} className="mt-4 min-h-12 rounded-full bg-forest px-6 font-semibold text-paper hover:bg-leaf">
                সব ভিডিও দেখুন
              </button>
            )}
          </div>
        ) : (
          <ul className="mt-10 grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
            <AnimatePresence mode="popLayout" initial={false}>
              {matches.slice(0, limit).map((video, index) => (
                <motion.li
                  key={video.id}
                  layout="position"
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.18 } }}
                  transition={{ duration: 0.5, delay: (index % PAGE) * 0.04, ease: [0.22, 1, 0.36, 1] }}
                >
                  <article className="group flex h-full flex-col">
                    <button
                      type="button"
                      onClick={() => play(video)}
                      aria-label={`ভিডিও দেখুন: ${video.title}`}
                      className="relative aspect-video w-full overflow-hidden rounded-2xl bg-forest transition-[translate,box-shadow] duration-500 group-hover:-translate-y-1.5 group-hover:shadow-lift"
                    >
                      <Cover src={video.cover} sizes="(min-width: 1024px) 400px, (min-width: 640px) 45vw, 92vw" className="transition-transform duration-700 ease-out-soft group-hover:scale-105" />
                      <span className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-full bg-paper text-forest transition-colors group-hover:bg-forest group-hover:text-paper">
                        <Play className="ml-0.5 size-4.5 fill-current" />
                      </span>
                    </button>
                    <h3 className="mt-4 text-xl leading-snug font-semibold">{video.title}</h3>
                    <div className="mt-1.5 flex flex-1 flex-col justify-between gap-2">
                      <p className="leading-snug text-ink-soft">
                        {video.place}, {region(video.upazila)?.name}, {region(video.district)?.name}
                      </p>
                      <p className="flex flex-wrap gap-x-6">
                        <button type="button" onClick={() => play(video)} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-leaf underline-offset-4 hover:underline">
                          ভিডিও দেখুন
                        </button>
                        <button type="button" onClick={() => showOnMap(video)} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-earth-dark underline-offset-4 hover:underline">
                          <MapPin className="size-4" /> মানচিত্রে দেখুন
                        </button>
                      </p>
                    </div>
                  </article>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        {matches.length > limit && (
          <div className="mt-14 text-center">
            <button type="button" onClick={() => setLimit(limit + PAGE)} className="min-h-14 rounded-full border-2 border-forest px-8 text-lg font-semibold text-forest transition-colors hover:bg-forest hover:text-paper">
              আরও {bn(Math.min(PAGE, matches.length - limit))}টি ভিডিও
            </button>
          </div>
        )}
      </div>

      <dialog
        ref={dialog}
        onClose={() => setPlaying(null)}
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        aria-label={playing?.title}
        className="w-[min(60rem,calc(100vw-2rem))] max-w-none overflow-visible bg-transparent backdrop:bg-forest-dark/85"
      >
        {playing && (
          <div className="card-in rounded-3xl bg-paper p-3 sm:p-4">
            <VideoPlayer key={playing.id} video={playing} sizes="960px" />
            <div className="flex items-start gap-4 p-3 pb-1">
              <div className="min-w-0 flex-1">
                <p className="text-lg leading-snug font-semibold sm:text-xl">{playing.title}</p>
                <a href={playing.url} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-leaf underline decoration-paddy underline-offset-4">
                  Facebook-এ দেখুন
                </a>
              </div>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="বন্ধ করুন" className="grid size-11 shrink-0 place-items-center rounded-full bg-cream hover:bg-paddy-soft">
                <X className="size-5" />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

function Select({ label, all, value, options, onChange, wide = false }: { label: string; all: string; value: string; options: [string, string][]; onChange: (value: string) => void; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "col-span-2" : ""}`}>
      <span className="block text-sm text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`select mt-1 min-h-12 w-full rounded-xl border border-line bg-white pl-3.5 text-base text-ink transition-colors hover:border-paddy ${wide ? "sm:w-60" : "sm:w-44"}`}
      >
        <option value="">{all}</option>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
