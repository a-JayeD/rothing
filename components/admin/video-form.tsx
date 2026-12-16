"use client";

import { LoaderCircle, MapPin } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveVideo, type SaveVideoResult } from "@/app/admin/actions";
import { Cover } from "@/components/cover";
import type { LatLng, Video } from "@/lib/types";
import { uploadImage } from "@/lib/upload";
import { Button, FileButton, inputClass, Notice } from "./ui";
import { useSave } from "./use-save";

const PinPicker = dynamic(() => import("./pin-picker"), {
  ssr: false,
  loading: () => (
    <div className="grid size-full place-items-center text-ink-soft">
      <LoaderCircle className="size-6 animate-spin" aria-label="Loading the map" />
    </div>
  ),
});

type Correction = { reason: string | null; start: LatLng | null };

/** Adds a video, or edits one when `video` is given. Only the two links have to be filled in. */
export function VideoForm({ video }: { video?: Video }) {
  const form = useRef<HTMLFormElement>(null);
  const correctionBox = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<SaveVideoResult | null>(null);
  const [busy, save] = useSave((error) => setResult({ status: "error", error }));
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [pin, setPin] = useState<LatLng | null>(null);
  const [cover, setCover] = useState<{ file: File; preview: string } | null>(null);
  const uploaded = useRef<{ file: File; url: string } | null>(null);

  useEffect(() => {
    if (correction) correctionBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [correction]);
  useEffect(() => {
    if (cover) return () => URL.revokeObjectURL(cover.preview);
  }, [cover]);

  const openMap = (reason: string | null, start: LatLng | null) => {
    setPin(start);
    setCorrection({ reason, start });
  };
  const closeMap = () => {
    setPin(null);
    setCorrection(null);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const fields = form.current!;
    const data = new FormData(fields);
    if (correction && pin) {
      data.set("pin_lat", String(pin.latitude));
      data.set("pin_lng", String(pin.longitude));
    }
    setResult(null);
    save(async () => {
      if (cover) {
        // Kept, so saving again after a map correction does not upload the same picture twice.
        if (uploaded.current?.file !== cover.file) uploaded.current = { file: cover.file, url: await uploadImage(cover.file, "covers") };
        data.set("thumbnail_url", uploaded.current.url);
      }
      const outcome = await saveVideo(video?.id ?? null, data);
      if (outcome.status === "pin") return openMap(outcome.reason, outcome.guess);
      setResult(outcome);
      if (outcome.status !== "saved") return;
      closeMap();
      setCover(null);
      uploaded.current = null;
      if (video) {
        (fields.elements.namedItem("title") as HTMLInputElement).value = outcome.title;
        (fields.elements.namedItem("location_name") as HTMLInputElement).value = outcome.place;
      } else {
        fields.reset();
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  const currentPin = video?.latitude != null && video.longitude != null ? { latitude: video.latitude, longitude: video.longitude } : null;

  return (
    <form ref={form} onSubmit={submit} className="mt-6 space-y-6">
      {result?.status === "saved" && (
        <Notice tone="good">
          <p className="font-semibold">{video ? "Changes saved." : "Video saved."}</p>
          <p>
            {result.title} · {result.place}
          </p>
          {result.coverMissing && <p className="mt-1">Facebook did not share a cover picture, so a drawn one is shown. You can upload your own.</p>}
          <p className="mt-1 flex gap-5 font-semibold underline underline-offset-4">
            <a href="/" target="_blank">
              Open website
            </a>
            {!video && <Link href={`/admin/videos/${result.id}`}>Edit this video</Link>}
          </p>
        </Notice>
      )}
      {video?.needs_location_check && !correction && result?.status !== "saved" && (
        <Notice tone="problem">This video is hidden from the website because its exact location is not known. Paste a better map link and save, or set the pin on the map.</Notice>
      )}

      <section className="space-y-5 rounded-2xl border border-line bg-cream p-5 sm:p-7">
        <label className="block">
          <span className="font-semibold">Video link</span>
          <input name="video_url" type="text" inputMode="url" required defaultValue={video?.video_url} placeholder="https://www.facebook.com/share/v/…" autoComplete="off" className={inputClass} />
          <span className="mt-1.5 block text-sm text-ink-soft">On Facebook, press Share, then Copy link.</span>
        </label>
        <label className="block">
          <span className="font-semibold">Google Maps link</span>
          <input name="maps_url" type="text" inputMode="url" required defaultValue={video?.maps_url} onChange={closeMap} placeholder="https://maps.app.goo.gl/…" autoComplete="off" className={inputClass} />
          <span className="mt-1.5 block text-sm text-ink-soft">In Google Maps, hold your finger on the exact spot to drop a pin, then press Share. District and upazila are filled in for you.</span>
        </label>

        {video && !correction && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
            {currentPin && (
              <p>
                {video.upazila}, {video.district}
                <span className="block text-sm text-ink-soft tabular-nums">
                  {currentPin.latitude}, {currentPin.longitude}
                </span>
              </p>
            )}
            <Button look="quiet" onClick={() => openMap(null, currentPin)}>
              <MapPin className="size-4.5" /> {currentPin ? "Move the pin" : "Set the pin on the map"}
            </Button>
          </div>
        )}

        {correction && (
          <div ref={correctionBox} className="space-y-3">
            {correction.reason && <Notice tone="problem">{correction.reason}</Notice>}
            <p className="font-semibold">Click the exact spot on the map, or drag the pin there. Then save.</p>
            <div className="h-[min(26rem,60svh)] overflow-hidden rounded-xl border border-line bg-river-soft">
              <PinPicker start={correction.start} onMove={setPin} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-6 text-sm text-ink-soft">
              <span className="tabular-nums">{pin ? `${pin.latitude.toFixed(6)}, ${pin.longitude.toFixed(6)}` : "No pin yet"}</span>
              <button type="button" onClick={closeMap} className="min-h-11 font-semibold underline underline-offset-4 hover:text-forest">
                {correction.reason ? "Use the link again instead" : "Leave the pin where it was"}
              </button>
            </div>
          </div>
        )}
      </section>

      <details open={Boolean(video)} className="rounded-2xl border border-line">
        <summary className="px-5 py-4 font-semibold sm:px-7">
          Optional details <span className="ml-1 font-normal text-ink-soft">title, description, date, cover picture</span>
        </summary>
        <div className="space-y-5 px-5 pt-1 pb-6 sm:px-7">
          <label className="block">
            <span className="text-sm font-medium">Title</span>
            <input name="title" maxLength={200} defaultValue={video?.title} placeholder="Taken from Facebook when left empty" className={inputClass} />
          </label>
          {video && (
            <label className="block">
              <span className="text-sm font-medium">Place name</span>
              <input name="location_name" maxLength={200} defaultValue={video.location_name ?? ""} className={inputClass} />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-medium">Description</span>
            <textarea name="description" rows={4} maxLength={5000} defaultValue={video?.description ?? ""} className={inputClass} />
          </label>
          <label className="block max-w-60">
            <span className="text-sm font-medium">Filming date</span>
            <input name="filmed_at" type="date" defaultValue={video?.filmed_at ?? ""} className={inputClass} />
          </label>
          <div>
            <span className="text-sm font-medium">Cover picture</span>
            <div className="mt-1.5 flex items-center gap-4">
              {(cover || video) && (
                <div className="relative aspect-[4/5] w-24 shrink-0 overflow-hidden rounded-xl bg-cream">
                  {cover ? <Image src={cover.preview} alt="" fill unoptimized className="object-cover" /> : <Cover src={video!.thumbnail_url} sizes="96px" />}
                </div>
              )}
              <FileButton onFile={(file) => setCover({ file, preview: URL.createObjectURL(file) })}>{cover || video?.thumbnail_url ? "Choose another" : "Choose a picture"}</FileButton>
            </div>
          </div>
        </div>
      </details>

      <fieldset className="flex flex-wrap gap-x-8 gap-y-2">
        <legend className="sr-only">Visibility</legend>
        {[
          { value: "on", text: "Show on the website" },
          { value: "off", text: "Keep as a draft" },
        ].map(({ value, text }) => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-2.5 font-medium">
            <input type="radio" name="is_published" value={value} defaultChecked={(value === "on") === (video?.is_published ?? true)} className="size-5 accent-forest" />
            {text}
          </label>
        ))}
      </fieldset>

      {result?.status === "error" && <Notice tone="problem">{result.error}</Notice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" busy={busy} disabled={correction !== null && !pin} className="min-w-40">
          {busy ? (video ? "Saving…" : "Finding the place…") : correction ? "Save with this pin" : video ? "Save changes" : "Add video"}
        </Button>
        <Link href="/admin/videos" className="inline-flex min-h-11 items-center px-3 font-semibold text-ink-soft hover:text-forest">
          Back to videos
        </Link>
      </div>
    </form>
  );
}
