"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import Image from "next/image";
import { useRef, type ReactNode } from "react";
import { Reveal } from "./reveal";

export function About({ portrait, brand, text, children }: { portrait: string; brand: string; text: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start end", "end start"] });
  const drift = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);

  return (
    <section id="about" aria-labelledby="about-heading" className="overflow-hidden bg-forest text-paper">
      <div className="grid lg:min-h-[44rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div ref={frame} className="relative min-h-[26rem] overflow-hidden sm:min-h-[34rem]">
          <motion.div className="absolute -inset-y-[8%] inset-x-0" style={still ? undefined : { y: drift }}>
            <Image src={portrait} alt={brand} fill sizes="(min-width: 1024px) 42vw, 100vw" className="object-cover object-[50%_25%]" />
          </motion.div>
        </div>
        <div className="flex items-center px-[clamp(1.25rem,6vw,7rem)] py-16 lg:py-28">
          <Reveal className="max-w-2xl">
            <h2 id="about-heading" className="display text-[clamp(2.4rem,5vw,4.25rem)]">
              আমাদের গল্প
            </h2>
            <div className="mt-6 space-y-5 text-lg leading-[1.85] text-paper/90 lg:text-xl lg:leading-[1.85]">
              {text.split(/\n{2,}/).map((paragraph) => (
                <p key={paragraph} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="mt-9">{children}</div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
