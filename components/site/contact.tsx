import Image from "next/image";
import { photoCredits, type Settings } from "@/lib/settings";
import { Reveal } from "./reveal";
import { SocialLinks } from "./social";

export function Contact({ settings }: { settings: Settings }) {
  const inUse = [...settings.hero_images, settings.background_image].flatMap((image) => photoCredits[image] ?? []);
  return (
    <footer id="contact" aria-labelledby="contact-heading" className="relative isolate overflow-hidden text-paper">
      <Image src={settings.background_image} alt="" fill sizes="100vw" className="-z-20 object-cover" />
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-forest-dark/95 via-forest-dark/65 to-forest-dark/55" />

      <div className="shell pt-28 pb-10 lg:pt-44">
        <Reveal>
          <h2 id="contact-heading" className="display text-[clamp(2.2rem,5vw,4.5rem)]">
            একসাথে কাজ করতে চান?
          </h2>
          <p className="mt-4 max-w-xl text-lg text-paper/90 lg:text-xl">ব্র্যান্ড প্রমোশন বা নতুন কোনো জায়গার খোঁজ দিতে আমাদের লিখুন।</p>
          <a href={`mailto:${settings.email}`} className="mt-8 inline-block max-w-full text-[clamp(1.3rem,4.2vw,3rem)] leading-tight font-semibold break-words underline decoration-paddy decoration-2 underline-offset-[0.28em] transition-colors hover:decoration-paper">
            {settings.email}
          </a>
          <SocialLinks settings={settings} className="mt-10" />
        </Reveal>

        <div className="mt-24 border-t border-paper/20 pt-6 text-sm leading-relaxed text-paper/80 lg:mt-36">
          <p className="text-base text-paper">
            <span className="font-bold">{settings.brand_name}</span>
            <span className="mx-2.5 text-paper/40">|</span>
            {settings.tagline}
          </p>
          <p className="mt-2">মানচিত্রের তথ্য: OpenStreetMap অবদানকারী, OpenFreeMap, বাংলাদেশ পরিসংখ্যান ব্যুরো ও OCHA।</p>
          {inUse.length > 0 && (
            <p>
              ছবি:{" "}
              {inUse.map((credit, index) => (
                <span key={credit.source}>
                  {index > 0 && ", "}
                  <a href={credit.source} target="_blank" rel="noopener" className="underline underline-offset-2">
                    {credit.author}
                  </a>
                </span>
              ))}{" "}
              (
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener license" className="underline underline-offset-2">
                CC BY-SA 4.0
              </a>
              )
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
