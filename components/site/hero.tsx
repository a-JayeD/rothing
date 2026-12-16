"use client";

import { ArrowDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { bn } from "@/lib/format";

const SLIDE_MS = 8000;

export function Hero({ images, heading, text }: { images: string[]; heading: string; text: string }) {
  const section = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const [current, setCurrent] = useState(0);
  // The other images are only downloaded once the page has settled.
  const [settled, setSettled] = useState(false);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  const drift = useTransform(scrollYProgress, [0, 1], ["0%", "18%"]);
  const fade = useTransform(scrollYProgress, [0, 0.65], [1, 0]);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), 2500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (still || images.length < 2) return;
    const timer = setTimeout(() => {
      if (!document.hidden) setCurrent((current + 1) % images.length);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [current, images.length, still]);

  const lines = heading.split("\n").filter(Boolean);
  return (
    <section ref={section} id="top" className="relative isolate flex h-svh min-h-[36rem] flex-col justify-end overflow-hidden bg-forest-dark">
      <motion.div className="absolute inset-0 -z-10" style={still ? undefined : { y: drift }}>
        <AnimatePresence initial={false}>
          <motion.div key={images[current]} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.8, ease: "easeInOut" }}>
            <Image src={images[current]} alt="" fill sizes="100vw" preload={current === 0} fetchPriority={current === 0 ? "high" : "auto"} className="hero-drift object-cover" />
          </motion.div>
        </AnimatePresence>
        {settled && images.length > 1 && (
          <div className="invisible absolute inset-0" aria-hidden>
            <Image src={images[(current + 1) % images.length]} alt="" fill sizes="100vw" loading="eager" />
          </div>
        )}
      </motion.div>
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-forest-dark/80 via-forest-dark/25 to-forest-dark/30" />

      <motion.div style={still ? undefined : { opacity: fade }} className="shell pb-[clamp(2rem,7vh,5rem)] text-paper">
        <h1 className="display text-[clamp(2.6rem,7.2vw,6.75rem)] leading-[1.16]">
          {lines.map((line, index) => (
            <span key={line} className="rise block" style={{ animationDelay: `${0.1 + index * 0.16}s` }}>
              {line}
            </span>
          ))}
        </h1>
        <div className="rise mt-6 flex flex-wrap items-end justify-between gap-x-12 gap-y-7" style={{ animationDelay: "0.45s" }}>
          <p className="max-w-xl text-lg leading-relaxed text-paper/90 md:text-xl">{text}</p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <a href="#map" className="group inline-flex min-h-14 items-center gap-3 rounded-full bg-paper px-7 text-lg font-semibold text-forest transition-colors hover:bg-paddy-soft">
              বাংলাদেশ ঘুরে দেখি
              <ArrowDown className="size-5 transition-transform duration-300 group-hover:translate-y-1" />
            </a>
            <a href="#about" className="inline-flex min-h-12 items-center text-lg font-medium underline decoration-paper/50 underline-offset-8 hover:decoration-paper">
              আমাদের গল্প
            </a>
          </div>
        </div>
        {images.length > 1 && (
          <div className="mt-8 flex gap-2" role="group" aria-label="পটভূমির ছবি">
            {images.map((image, index) => (
              <button key={image} type="button" onClick={() => setCurrent(index)} aria-label={`ছবি ${bn(index + 1)}`} aria-pressed={index === current} className="group py-3">
                <span className={`block h-1 rounded-full transition-all duration-500 ${index === current ? "w-12 bg-paper" : "w-6 bg-paper/45 group-hover:bg-paper/75"}`} />
              </button>
            ))}
          </div>
        )}
      </motion.div>
    </section>
  );
}
