"use client";

import { ExternalLink, MapPin, X } from "lucide-react";
import { motion, useDragControls, type PanInfo } from "motion/react";
import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { Cover } from "@/components/cover";
import { useExplorer } from "@/components/explorer";
import { VideoPlayer } from "@/components/video-player";
import { bn, bnCoordinates, bnDate } from "@/lib/format";

const wideQuery = "(min-width: 1024px)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(wideQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useIsWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(wideQuery).matches, () => true);

type Selection = { locationId: string; videoId: string };

/**
 * Every video filmed at the chosen pin: a side panel on large screens, a bottom sheet on phones.
 * The selection comes in as a prop so the panel keeps its content while it slides away.
 */
export function LocationPanel({ selected }: { selected: Selection }) {
  const { clearSelection } = useExplorer();
  const wide = useIsWide();
  const drag = useDragControls();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && clearSelection();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Keyboard users carry on from the map instead of the top of the page.
      if (document.activeElement === document.body) document.querySelector<HTMLElement>("#map-view canvas")?.focus({ preventScroll: true });
    };
  }, [clearSelection]);

  if (wide) {
    return (
      <motion.aside
        aria-label="জায়গার ভিডিও"
        initial={{ opacity: 0, x: -32 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -32 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="absolute top-20 bottom-6 left-6 z-20 flex w-[25rem] flex-col overflow-hidden rounded-3xl bg-paper shadow-lift"
      >
        <Content selected={selected} headingRef={heading} />
      </motion.aside>
    );
  }

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) clearSelection();
  };
  return (
    <motion.aside
      aria-label="জায়গার ভিডিও"
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 34, stiffness: 320 }}
      drag="y"
      dragControls={drag}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.8 }}
      onDragEnd={onDragEnd}
      className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[64svh] flex-col rounded-t-3xl bg-paper pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_40px_-12px_rgb(29_43_35/0.4)] sm:mx-auto sm:max-w-xl"
    >
      <div onPointerDown={(event) => drag.start(event)} className="grid h-7 shrink-0 cursor-grab touch-none place-items-center">
        <span className="h-1.5 w-11 rounded-full bg-line" />
      </div>
      <Content selected={selected} headingRef={heading} />
    </motion.aside>
  );
}

function Content({ selected, headingRef }: { selected: Selection; headingRef: RefObject<HTMLHeadingElement | null> }) {
  const { select, clearSelection, location, video, region } = useExplorer();
  const spot = location(selected.locationId);
  const current = video(selected.videoId);
  const others = spot.videoIds.filter((id) => id !== current.id).map(video);

  return (
    <>
      <header className="flex items-start gap-3 px-5 pt-1 pb-4 lg:pt-5">
        <MapPin className="mt-1 size-5 shrink-0 text-earth" />
        <div className="min-w-0 flex-1">
          <h3 ref={headingRef} tabIndex={-1} className="leading-snug font-semibold outline-none">
            {spot.name}
          </h3>
          <p className="text-sm text-ink-soft">
            {region(spot.upazila)?.name}, {region(spot.district)?.name}
            <span className="mx-1.5 text-line">|</span>
            <span className="whitespace-nowrap">{bnCoordinates(spot.lat, spot.lng)}</span>
          </p>
        </div>
        <button type="button" onClick={clearSelection} aria-label="বন্ধ করুন" className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-paddy-soft">
          <X className="size-5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
        <VideoPlayer key={current.id} video={current} sizes="(min-width: 1024px) 400px, 100vw" />
        <h4 className="mt-4 text-lg leading-snug font-semibold">{current.title}</h4>
        {current.filmedAt && <p className="mt-1 text-sm text-ink-soft">ধারণ: {bnDate(current.filmedAt)}</p>}
        {current.description && <p className="mt-2 text-[0.95rem] whitespace-pre-line text-ink-soft">{current.description}</p>}
        <a href={current.url} target="_blank" rel="noopener" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-leaf underline decoration-paddy underline-offset-4 hover:decoration-2">
          Facebook-এ দেখুন <ExternalLink className="size-4" />
        </a>

        {others.length > 0 && (
          <section className="mt-5 border-t border-line pt-5">
            <h5 className="text-sm text-ink-soft">এই জায়গার আরও {bn(others.length)}টি ভিডিও</h5>
            <ul className="mt-2 -mx-2">
              {others.map((other) => (
                <li key={other.id}>
                  <button type="button" onClick={() => select(spot.id, other.id)} className="flex w-full items-center gap-3.5 rounded-2xl p-2 text-left transition-colors hover:bg-paddy-soft">
                    <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-forest">
                      <Cover src={other.cover} sizes="112px" />
                    </span>
                    <span className="line-clamp-2 text-[0.95rem] leading-snug font-medium">{other.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
