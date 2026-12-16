import { Plus } from "lucide-react";
import Link from "next/link";

export function PageTitle({ title, text, add = false }: { title: string; text?: string; add?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        {text && <p className="mt-1 text-ink-soft">{text}</p>}
      </div>
      {add && (
        <Link href="/admin/videos/new" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-forest px-5 font-semibold text-paper transition-colors hover:bg-leaf">
          <Plus className="size-5" /> Add new video
        </Link>
      )}
    </div>
  );
}
