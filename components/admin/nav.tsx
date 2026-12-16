"use client";

import { Clapperboard, ExternalLink, Image as ImageIcon, LayoutDashboard, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/admin/actions";

const items = [
  { href: "/admin", label: "Dashboard", short: "Home", Icon: LayoutDashboard },
  { href: "/admin/videos", label: "Manage videos", short: "Videos", Icon: Clapperboard },
  { href: "/admin/images", label: "Website images", short: "Images", Icon: ImageIcon },
  { href: "/admin/settings", label: "Website settings", short: "Settings", Icon: Settings },
];

export function AdminNav({ email }: { email: string }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));
  return (
    <>
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col border-r border-line bg-cream p-5 lg:flex">
        <p className="px-3 text-2xl font-bold tracking-tight text-forest">RoThing</p>
        <nav aria-label="Dashboard" className="mt-8 space-y-1">
          {items.map(({ href, label, Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-ink-soft transition-colors hover:bg-paddy-soft hover:text-forest aria-[current]:bg-forest aria-[current]:text-paper">
              <Icon className="size-5" /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1">
          <a href="/" target="_blank" className="flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium text-ink-soft hover:bg-paddy-soft hover:text-forest">
            <ExternalLink className="size-5" /> Open website
          </a>
          <form action={signOut}>
            <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-medium text-ink-soft hover:bg-paddy-soft hover:text-forest">
              <LogOut className="size-5" /> Log out
            </button>
          </form>
          <p className="truncate px-3 pt-2 text-sm text-ink-soft" title={email}>
            {email}
          </p>
        </div>
      </aside>

      <header className="flex items-center justify-between border-b border-line bg-cream px-4 py-2 lg:hidden">
        <p className="text-xl font-bold tracking-tight text-forest">RoThing</p>
        <div className="flex">
          <a href="/" target="_blank" aria-label="Open website" className="grid size-11 place-items-center text-ink-soft">
            <ExternalLink className="size-5" />
          </a>
          <form action={signOut}>
            <button type="submit" aria-label="Log out" className="grid size-11 place-items-center text-ink-soft">
              <LogOut className="size-5" />
            </button>
          </form>
        </div>
      </header>
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-cream pb-[env(safe-area-inset-bottom)] lg:hidden">
        {items.map(({ href, short, Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-soft aria-[current]:text-forest">
            <Icon className="size-5.5" /> {short}
          </Link>
        ))}
      </nav>
    </>
  );
}
