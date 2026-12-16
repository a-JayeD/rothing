"use client";

import { Menu, X } from "lucide-react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";

const links = [
  { href: "#map", label: "মানচিত্র" },
  { href: "#videos", label: "ভিডিও" },
  { href: "#about", label: "আমাদের গল্প" },
  { href: "#contact", label: "যোগাযোগ" },
];

/** Clear over the hero, out of the way while reading or using the map, back when scrolling up. */
export function Header({ brand }: { brand: string }) {
  const { scrollY } = useScroll();
  const [place, setPlace] = useState<"top" | "hidden" | "shown">("top");
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const before = scrollY.getPrevious() ?? 0;
    const map = document.getElementById("map")?.getBoundingClientRect();
    const onMap = map ? map.top < 80 && map.bottom > window.innerHeight * 0.5 : false;
    if (y < 80) setPlace("top");
    else if (onMap || y > before) setPlace("hidden");
    else if (before - y > 2) setPlace("shown");
    if (y > before + 4) setOpen(false);
  });

  const clear = place === "top" && !open;
  return (
    <motion.header
      initial={false}
      animate={{ y: place === "hidden" && !open ? "-105%" : "0%" }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      onFocusCapture={() => place === "hidden" && setPlace("shown")}
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${clear ? "text-paper" : `bg-paper text-forest ${place === "hidden" ? "" : "shadow-lift"}`}`}
    >
      <div className="shell flex h-18 items-center justify-between">
        <a href="#top" className="text-2xl font-bold tracking-tight">
          {brand}
        </a>
        <nav aria-label="প্রধান মেনু" className="hidden gap-8 md:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="py-2 font-medium decoration-2 underline-offset-8 hover:underline">
              {link.label}
            </a>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"}
          className="-mr-3 grid size-12 place-items-center md:hidden"
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav id="menu" aria-label="প্রধান মেনু" className="shell card-in pb-5 md:hidden">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="display block border-t border-line py-3 text-2xl">
              {link.label}
            </a>
          ))}
        </nav>
      )}
    </motion.header>
  );
}
