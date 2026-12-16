import Link from "next/link";
import { silhouette } from "@/lib/silhouette";

export const metadata = { title: "পাতাটি পাওয়া যায়নি | RoThing" };

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-cream px-6 py-16 text-center">
      <div>
        <svg viewBox={silhouette.viewBox} className="mx-auto h-44 fill-paddy" aria-hidden>
          <path d={silhouette.path} />
        </svg>
        <h1 className="display mt-8 text-4xl text-forest sm:text-5xl">এই পথে কিছু নেই</h1>
        <p className="mt-3 text-lg text-ink-soft">আপনি যে পাতাটি খুঁজছেন, সেটি এখানে নেই।</p>
        <Link href="/" className="mt-8 inline-flex min-h-13 items-center rounded-full bg-forest px-8 text-lg font-semibold text-paper transition-colors hover:bg-leaf">
          মানচিত্রে ফিরে যাই
        </Link>
      </div>
    </main>
  );
}
