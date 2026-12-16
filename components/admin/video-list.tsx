"use client";

import { Pencil, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { deleteVideo, setPublished, type Result } from "@/app/admin/actions";
import { Cover } from "@/components/cover";
import type { Video } from "@/lib/types";
import { ConfirmButton, inputClass, Notice } from "./ui";
import { useSave } from "./use-save";

const added = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const unique = (values: (string | null)[]) => [...new Set(values.filter((value) => value !== null))].sort();

export function VideoList({ videos }: { videos: Video[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, save] = useSave(setError);
  const [working, setWorking] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");

  const words = search.trim().toLowerCase().split(/\s+/);
  const shown = videos.filter((video) => {
    const text = [video.title, video.location_name, video.upazila, video.district, video.video_url].join(" ").toLowerCase();
    return (!district || video.district === district) && (!upazila || video.upazila === upazila) && words.every((word) => text.includes(word));
  });

  const run = (id: string, action: () => Promise<Result>) => {
    setWorking(id);
    setError(null);
    save(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-x-3 sm:grid-cols-[1fr_11rem_11rem]">
        <label className="relative block">
          <span className="sr-only">Search videos</span>
          <Search className="pointer-events-none absolute top-5.25 left-3.5 size-4.5 text-ink-soft" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search title or place" className={`${inputClass} pl-10`} />
        </label>
        <select
          aria-label="District"
          value={district}
          onChange={(event) => {
            setDistrict(event.target.value);
            setUpazila("");
          }}
          className={inputClass}
        >
          <option value="">All districts</option>
          {unique(videos.map((video) => video.district)).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select aria-label="Upazila" value={upazila} onChange={(event) => setUpazila(event.target.value)} className={inputClass}>
          <option value="">All upazilas</option>
          {unique(videos.filter((video) => !district || video.district === district).map((video) => video.upazila)).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      {error && <Notice tone="problem">{error}</Notice>}
      <p className="text-sm text-ink-soft" aria-live="polite">
        {shown.length === videos.length ? `${videos.length} videos` : `${shown.length} of ${videos.length} videos`}
      </p>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-6 py-14 text-center text-ink-soft">
          {videos.length === 0 ? "No videos yet. Add the first one with two links." : "No videos match this search."}
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {shown.map((video) => {
            const pending = busy && working === video.id;
            return (
              <li key={video.id} className={`flex flex-wrap items-center gap-x-4 py-3 transition-opacity sm:flex-nowrap ${pending ? "opacity-50" : ""}`}>
                <div className="relative h-18 w-14 shrink-0 overflow-hidden rounded-lg bg-cream">
                  <Cover src={video.thumbnail_url} sizes="56px" />
                </div>
                <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-0">
                  <Link href={`/admin/videos/${video.id}`} className="line-clamp-2 leading-snug font-semibold hover:text-leaf">
                    {video.title}
                  </Link>
                  {video.needs_location_check ? (
                    <p className="mt-0.5 text-sm font-semibold text-danger">Hidden until its location is set</p>
                  ) : (
                    <p className="mt-0.5 truncate text-sm text-ink-soft">{[video.location_name, video.upazila, video.district].filter(Boolean).join(" · ")}</p>
                  )}
                  <p className="text-sm text-ink-soft">Added {added.format(new Date(video.created_at))}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={video.is_published}
                  aria-label={`Show “${video.title}” on the website`}
                  disabled={pending}
                  onClick={() => run(video.id, () => setPublished(video.id, !video.is_published))}
                  className="group ml-18 flex min-h-11 w-32 shrink-0 items-center gap-2.5 text-sm font-medium sm:ml-0"
                >
                  <span className="relative h-6 w-10 rounded-full bg-ink-soft/40 transition-colors group-aria-checked:bg-leaf">
                    <span className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-4" />
                  </span>
                  {!video.is_published ? "Draft" : video.needs_location_check ? "Waiting" : "Published"}
                </button>
                <div className="ml-auto flex">
                  <Link href={`/admin/videos/${video.id}`} aria-label={`Edit “${video.title}”`} title="Edit" className="grid size-11 place-items-center rounded-xl text-ink-soft hover:bg-cream hover:text-forest">
                    <Pencil className="size-4.5" />
                  </Link>
                  <ConfirmButton
                    question="Delete this video?"
                    detail={`“${video.title}” will be removed from the website. The video on Facebook is not touched. This cannot be undone.`}
                    confirm="Delete"
                    label={`Delete “${video.title}”`}
                    trigger={<Trash2 className="size-4.5" />}
                    onConfirm={() => run(video.id, () => deleteVideo(video.id))}
                    className="grid size-11 place-items-center rounded-xl text-ink-soft hover:bg-[#f8e7e2] hover:text-danger"
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
