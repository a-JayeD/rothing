"use client";

import { LoaderCircle, Star, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { deleteImage, saveImageChoices, type Result } from "@/app/admin/actions";
import type { Settings } from "@/lib/settings";
import { uploadImage } from "@/lib/upload";
import { Button, ConfirmButton, FileButton, Notice } from "./ui";
import { useSave } from "./use-save";

type Choices = Pick<Settings, "hero_images" | "creator_image" | "background_image">;

export function ImageManager({ choices, uploaded }: { choices: Choices; uploaded: { url: string; name: string }[] }) {
  const [notice, setNotice] = useState<{ tone: "good" | "problem"; text: string } | null>(null);
  const [busy, save] = useSave((text) => setNotice({ tone: "problem", text }));
  const { hero_images: heroes } = choices;
  const unused = uploaded.filter(({ url }) => !heroes.includes(url) && url !== choices.creator_image && url !== choices.background_image);

  const run = (done: string, action: () => Promise<Result>) => {
    setNotice(null);
    save(async () => {
      const result = await action();
      setNotice(result.ok ? { tone: "good", text: done } : { tone: "problem", text: result.error });
    });
  };
  const choose = (done: string, next: Partial<Choices>) => run(done, () => saveImageChoices(next));
  const upload = (file: File, done: string, use: (url: string) => Partial<Choices>) => run(done, async () => saveImageChoices(use(await uploadImage(file, "site"))));

  const single = (key: "creator_image" | "background_image", title: string, text: string, shape: string) => (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-ink-soft">{text}</p>
      <div className={`relative mt-4 mb-3 overflow-hidden rounded-2xl bg-cream ${shape}`}>
        <Image src={choices[key]} alt={title} fill sizes="(min-width: 640px) 24rem, 100vw" className="object-cover" />
      </div>
      <FileButton disabled={busy} onFile={(file) => upload(file, "The new picture is on the website.", (url) => ({ [key]: url }))}>
        Replace
      </FileButton>
    </section>
  );

  return (
    <div className="mt-6 space-y-12">
      {(busy || notice) && (
        <div className="sticky top-3 z-20">
          {busy ? (
            <p role="status" className="flex items-center gap-2.5 rounded-xl bg-forest px-4 py-3 text-paper">
              <LoaderCircle className="size-5 animate-spin" /> Saving…
            </p>
          ) : (
            notice && <Notice tone={notice.tone}>{notice.text}</Notice>
          )}
        </div>
      )}

      <section>
        <h2 className="text-lg font-semibold">First screen</h2>
        <p className="text-ink-soft">These pictures take turns at the top of the website. The main one is shown first.</p>
        <ul className="mt-4 grid gap-5 sm:grid-cols-2">
          {heroes.map((url, index) => (
            <li key={url}>
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-cream">
                <Image src={url} alt={`First screen picture ${index + 1}`} fill sizes="(min-width: 640px) 30rem, 100vw" className="object-cover" />
                {index === 0 && <span className="absolute top-3 left-3 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-forest">Main picture</span>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <FileButton disabled={busy} onFile={(file) => upload(file, "The new picture is on the website.", (next) => ({ hero_images: heroes.map((old) => (old === url ? next : old)) }))}>
                  Replace
                </FileButton>
                {index > 0 && (
                  <Button look="quiet" disabled={busy} onClick={() => choose("The main picture was changed.", { hero_images: [url, ...heroes.filter((other) => other !== url)] })}>
                    <Star className="size-4.5" /> Make main
                  </Button>
                )}
                {heroes.length > 1 && (
                  <Button look="quiet" disabled={busy} onClick={() => choose("The picture was taken off the first screen.", { hero_images: heroes.filter((other) => other !== url) })}>
                    <X className="size-4.5" /> Take off
                  </Button>
                )}
              </div>
            </li>
          ))}
          <li>
            <FileButton disabled={busy} onFile={(file) => upload(file, "The picture was added to the first screen.", (url) => ({ hero_images: [...heroes, url] }))} className="aspect-video w-full border-dashed">
              Add a picture
            </FileButton>
          </li>
        </ul>
      </section>

      <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2">
        {single("creator_image", "Creator portrait", "Shown beside your story.", "aspect-[4/5] max-w-72")}
        {single("background_image", "Contact picture", "Shown with the contact section.", "aspect-video")}
      </div>

      <section>
        <h2 className="text-lg font-semibold">Unused pictures</h2>
        <p className="text-ink-soft">Earlier uploads that are not on the website now. Use one again, or delete it.</p>
        {unused.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-line px-6 py-8 text-center text-ink-soft">There are no unused pictures.</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {unused.map(({ url, name }) => (
              <li key={url}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream">
                  <Image src={url} alt={name} fill sizes="15rem" className="object-cover" />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <select
                    aria-label={`Use ${name}`}
                    value=""
                    disabled={busy}
                    onChange={(event) => {
                      const slot = event.target.value as keyof Choices;
                      choose("The picture is on the website.", slot === "hero_images" ? { hero_images: [...heroes, url] } : { [slot]: url });
                    }}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-2 text-sm font-semibold"
                  >
                    <option value="" disabled>
                      Use as…
                    </option>
                    <option value="hero_images">First screen</option>
                    <option value="creator_image">Creator portrait</option>
                    <option value="background_image">Contact picture</option>
                  </select>
                  <ConfirmButton
                    question="Delete this picture?"
                    detail="It is not used on the website. This cannot be undone."
                    confirm="Delete"
                    label={`Delete ${name}`}
                    trigger={<Trash2 className="size-4.5" />}
                    onConfirm={() => run("The picture was deleted.", () => deleteImage(url))}
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-ink-soft hover:bg-[#f8e7e2] hover:text-danger"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
