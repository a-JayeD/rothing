"use client";

import { ArrowDown, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { noFilter, useExplorer } from "@/components/explorer";
import { bn } from "@/lib/format";
import { silhouette } from "@/lib/silhouette";
import { LocationPanel } from "./location-panel";
import type { MapHandle, View } from "./map-canvas";

const MapCanvas = dynamic(() => import("./map-canvas"), { ssr: false });

const ease = [0.22, 1, 0.36, 1] as const;

export function MapSection() {
  const { explore, region, selected, clearSelection, setFilter } = useExplorer();
  const section = useRef<HTMLElement>(null);
  const handle = useRef<MapHandle>(null);
  const [near, setNear] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [view, setView] = useState<View>({ level: "country", district: null, upazila: null });
  const [immersive, setImmersive] = useState(false);

  // The map library is only downloaded once the visitor is about to reach it.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: "900px 0px" });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!immersive) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !selected && setImmersive(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [immersive, selected]);

  // The bottom sheet covers most of a phone's screen, so bring the map itself up to the visible part.
  const selectedId = selected?.locationId;
  useEffect(() => {
    if (selectedId && !immersive && !window.matchMedia("(min-width: 1024px)").matches) document.getElementById("map-view")?.scrollIntoView();
  }, [selectedId, immersive]);

  const onView = useCallback(
    (next: View) =>
      setView((old) => (old.level === next.level && old.district?.code === next.district?.code && old.upazila?.code === next.upazila?.code ? old : next)),
    [],
  );
  const onReady = useCallback(() => setStatus("ready"), []);
  const onFailure = useCallback(() => setStatus("failed"), []);

  const area = view.upazila ?? view.district;
  const summary = area && region(area.code);
  const districtSummary = view.district && region(view.district.code);
  const atCountry = view.level === "country";

  const stats = area
    ? [
        { label: "ভিডিও", value: summary?.videos ?? 0 },
        { label: "জায়গা", value: summary?.locations ?? 0 },
        ...(view.upazila ? [] : [{ label: "উপজেলা ও শহর", value: explore.upazilas.filter((upazila) => upazila.parent === area.code).length }]),
      ]
    : [
        { label: "ভিডিও", value: explore.videos.length },
        { label: "জায়গা", value: explore.locations.length },
        { label: "জেলা", value: explore.districts.length },
      ];

  const showList = () => {
    setImmersive(false);
    clearSelection();
    setFilter({ ...noFilter, district: view.district?.code ?? "", upazila: view.upazila && region(view.upazila.code) ? view.upazila.code : "" });
    document.getElementById("videos")?.scrollIntoView();
  };

  return (
    <section ref={section} id="map" aria-labelledby="map-heading" className="-scroll-mt-18 bg-cream">
      <div className="shell pt-16 pb-2 lg:hidden">
        <MapHeading />
      </div>

      <div
        id="map-view"
        className={`explorer -scroll-mt-18 bg-cream ${immersive ? "fixed inset-0 z-50" : "relative h-[calc(100svh-15rem)] min-h-[31rem] lg:h-svh lg:min-h-[44rem]"}`}
      >
        {near && status !== "failed" && (
          <MapCanvas immersive={immersive} onImmersiveChange={setImmersive} onView={onView} onReady={onReady} onFailure={onFailure} handleRef={handle} />
        )}

        <AnimatePresence>
          {status === "loading" && (
            <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-cream lg:pl-[30vw]" role="status">
              <div className="grid justify-items-center gap-5">
                <svg viewBox={silhouette.viewBox} className="h-[46svh] animate-pulse fill-paddy/40 stroke-leaf" strokeWidth="0.5" aria-hidden>
                  <path d={silhouette.path} />
                </svg>
                <p className="text-ink-soft">মানচিত্র আসছে…</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {status === "failed" && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div className="max-w-md">
              <svg viewBox={silhouette.viewBox} className="mx-auto h-40 fill-paddy/50" aria-hidden>
                <path d={silhouette.path} />
              </svg>
              <p className="mt-6 text-lg font-semibold">এই ব্রাউজারে ত্রিমাত্রিক মানচিত্র চালানো যাচ্ছে না।</p>
              <p className="mt-1 text-ink-soft">নিচের তালিকা থেকে জেলা ও উপজেলা ধরে সব ভিডিও দেখতে পারবেন।</p>
              <button type="button" onClick={showList} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-forest px-6 font-semibold text-paper hover:bg-leaf">
                ভিডিওর তালিকা <ArrowDown className="size-4" />
              </button>
            </div>
          </div>
        )}

        {/* Large screens: the heading sits in the open space beside the country and steps aside on zoom. */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-full lg:block">
          <motion.div
            className="shell absolute inset-x-0 top-[17%]"
            initial={false}
            animate={{ opacity: atCountry && !selected ? 1 : 0, x: atCountry && !selected ? 0 : -40 }}
            transition={{ duration: 0.6, ease }}
            aria-hidden={!atCountry}
          >
            <div className="max-w-[26rem]">
              <MapHeading id="map-heading-wide" />
            </div>
          </motion.div>
        </div>

        {status === "ready" && (
          <>
            <nav aria-label="মানচিত্রের অবস্থান" className="absolute top-4 left-4 z-10 max-w-[calc(100%-2rem)] sm:left-6 lg:top-6">
              <AnimatePresence>
                {!atCountry && (
                  <motion.ol
                    initial={{ opacity: 0, y: -12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.4, ease }}
                    className="flex flex-wrap items-center rounded-full bg-paper px-2 text-[0.95rem] text-forest shadow-lift"
                  >
                    <Crumb
                      onClick={() => {
                        clearSelection();
                        handle.current?.goHome();
                      }}
                    >
                      বাংলাদেশ
                    </Crumb>
                    {view.district && (
                      <Crumb
                        divided
                        current={!view.upazila}
                        onClick={
                          districtSummary
                            ? () => {
                                clearSelection();
                                handle.current?.goTo(districtSummary);
                              }
                            : undefined
                        }
                      >
                        {view.district.name}
                      </Crumb>
                    )}
                    {view.upazila && (
                      <Crumb divided current>
                        {view.upazila.name}
                      </Crumb>
                    )}
                  </motion.ol>
                )}
              </AnimatePresence>
            </nav>

            <AnimatePresence>
              {!selected && (
                <motion.div
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 24 }}
                  transition={{ duration: 0.5, ease }}
                  className="absolute bottom-10 left-4 z-10 rounded-2xl bg-paper px-5 py-3.5 shadow-lift sm:left-6 lg:bottom-12 lg:left-[max(4rem,calc((100vw-82rem)/2+4rem))] lg:px-6 lg:py-4"
                >
                  <dl className="flex gap-6 lg:gap-8" aria-live="polite">
                    {stats.map(({ label, value }) => (
                      <div key={label} className="flex flex-col-reverse">
                        <dt className="text-sm leading-tight text-ink-soft">{label}</dt>
                        <dd className="text-2xl leading-tight font-semibold text-forest lg:text-3xl">{bn(value)}</dd>
                      </div>
                    ))}
                  </dl>
                  {area && (
                    <button type="button" onClick={showList} disabled={!summary} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-leaf disabled:font-normal disabled:text-ink-soft">
                      {summary ? (
                        <>
                          {area.name}-এর ভিডিওর তালিকা <ArrowDown className="size-4" />
                        </>
                      ) : (
                        `${area.name}-এ এখনও ভিডিও নেই`
                      )}
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}

        <AnimatePresence>{selected && <LocationPanel key="panel" selected={selected} />}</AnimatePresence>
      </div>
    </section>
  );
}

function MapHeading({ id = "map-heading" }: { id?: string }) {
  return (
    <>
      <h2 id={id} className="display text-[clamp(2.1rem,3.6vw,3.4rem)] text-forest">
        মানচিত্রে খুঁজে নিন বাংলাদেশের সৌন্দর্য
      </h2>
      <p className="mt-4 text-lg text-ink-soft">যে জায়গাগুলো ক্যামেরায় ধরে রেখেছি, ঘুরে দেখুন সেই সব গল্প।</p>
    </>
  );
}

function Crumb({ children, onClick, current = false, divided = false }: { children: React.ReactNode; onClick?: () => void; current?: boolean; divided?: boolean }) {
  return (
    <li className="flex items-center">
      {divided && <ChevronRight className="size-4 text-paddy" aria-hidden />}
      <button
        type="button"
        onClick={onClick}
        disabled={current || !onClick}
        aria-current={current ? "location" : undefined}
        className="min-h-11 rounded-full px-2.5 underline-offset-4 enabled:hover:underline aria-[current]:font-semibold disabled:cursor-default"
      >
        {children}
      </button>
    </li>
  );
}
