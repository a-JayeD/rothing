import Image from "next/image";
import { silhouette } from "@/lib/silhouette";

/** A video's cover picture, or a drawn stand-in when it has none. Fills its (positioned) parent. */
export function Cover({ src, sizes, className = "" }: { src: string | null; sizes: string; className?: string }) {
  if (src) return <Image src={src} alt="" fill sizes={sizes} className={`object-cover ${className}`} />;
  return (
    <span className={`absolute inset-0 grid place-items-center bg-leaf ${className}`} aria-hidden>
      <svg viewBox={silhouette.viewBox} className="h-[70%] fill-paddy/70">
        <path d={silhouette.path} />
      </svg>
    </span>
  );
}
