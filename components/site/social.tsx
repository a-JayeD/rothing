import type { SVGProps } from "react";
import type { Settings } from "@/lib/settings";

// Brand marks are not part of the Lucide icon set.
const Facebook = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M13.6 21.5v-8h2.7l.5-3.3h-3.2V8.1c0-1 .4-1.7 1.8-1.7h1.6V3.5c-.4 0-1.4-.2-2.5-.2-2.6 0-4.3 1.6-4.3 4.4v2.5H7.3v3.3h2.9v8z" />
  </svg>
);
const YouTube = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
    <path d="M22 8.1a2.9 2.9 0 0 0-2-2.1C18.2 5.5 12 5.5 12 5.5s-6.2 0-8 .5A2.9 2.9 0 0 0 2 8.1 30 30 0 0 0 1.6 12 30 30 0 0 0 2 15.9a2.9 2.9 0 0 0 2 2.1c1.8.5 8 .5 8 .5s6.2 0 8-.5a2.9 2.9 0 0 0 2-2.1 30 30 0 0 0 .4-3.9 30 30 0 0 0-.4-3.9zM10 15V9l5.2 3z" />
  </svg>
);
const Instagram = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden {...props}>
    <rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5" />
    <circle cx="12" cy="12" r="4.1" />
    <circle cx="17.1" cy="6.9" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export function SocialLinks({ settings, className = "" }: { settings: Settings; className?: string }) {
  const links = [
    { name: "Facebook", url: settings.facebook_url, Icon: Facebook },
    { name: "YouTube", url: settings.youtube_url, Icon: YouTube },
    { name: "Instagram", url: settings.instagram_url, Icon: Instagram },
  ].filter((link) => link.url);
  return (
    <ul className={`flex flex-wrap gap-x-7 gap-y-1 ${className}`}>
      {links.map(({ name, url, Icon }) => (
        <li key={name}>
          <a href={url} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center gap-2.5 text-lg font-medium decoration-2 underline-offset-8 hover:underline">
            <Icon className="size-6" /> {name}
          </a>
        </li>
      ))}
    </ul>
  );
}
