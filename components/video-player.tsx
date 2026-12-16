"use client";

import { ExternalLink, Play } from "lucide-react";
import { useState } from "react";
import { Cover } from "@/components/cover";
import type { PublicVideo } from "@/lib/explore";

const playerUrl = (embedUrl: string) =>
  `https://www.facebook.com/plugins/video.php?${new URLSearchParams({ href: embedUrl, show_text: "false", autoplay: "true", allowfullscreen: "true" })}`;

/**
 * Shows the cover first and loads Facebook's official player only when asked, so opening a place on
 * the map costs nothing extra. Videos without a player address open on Facebook instead.
 */
export function VideoPlayer({ video, sizes }: { video: PublicVideo; sizes: string }) {
  const [playing, setPlaying] = useState(false);
  const face = (
    <>
      <Cover src={video.cover} sizes={sizes} className="transition-transform duration-700 group-hover:scale-105" />
      <span className="absolute inset-0 bg-forest-dark/15 transition-colors group-hover:bg-forest-dark/30" />
      <span className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-paper text-forest shadow-lift transition-transform duration-300 group-hover:scale-110">
        {video.embedUrl ? <Play className="ml-1 size-6 fill-current" /> : <ExternalLink className="size-6" />}
      </span>
    </>
  );
  const frame = "group relative block aspect-video w-full overflow-hidden rounded-2xl bg-forest-dark";

  if (!video.embedUrl) {
    return (
      <a href={video.url} target="_blank" rel="noopener" className={frame} aria-label={`Facebook-এ দেখুন: ${video.title}`}>
        {face}
      </a>
    );
  }
  if (!playing) {
    return (
      <button type="button" onClick={() => setPlaying(true)} className={frame} aria-label={`ভিডিও চালান: ${video.title}`}>
        {face}
      </button>
    );
  }
  return (
    <div className={frame}>
      <iframe
        src={playerUrl(video.embedUrl)}
        title={video.title}
        className="absolute inset-0 size-full border-0"
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
        allowFullScreen
      />
    </div>
  );
}
