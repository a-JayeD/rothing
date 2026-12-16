"use client";

import { useState, type FormEvent } from "react";
import { saveSettings, type Result } from "@/app/admin/actions";
import type { Settings } from "@/lib/settings";
import { Button, inputClass, Notice } from "./ui";
import { useSave } from "./use-save";

type TextKey = Exclude<keyof Settings, "hero_images" | "creator_image" | "background_image">;
type Field = { key: TextKey; label: string; help?: string; rows?: number; limit?: number; type?: "email" | "url" };

const groups: { title: string; fields: Field[] }[] = [
  {
    title: "Brand and first screen",
    fields: [
      { key: "brand_name", label: "Brand name", limit: 60 },
      { key: "tagline", label: "Tagline", help: "Used in search results and when the site is shared.", limit: 160 },
      { key: "hero_heading", label: "Main heading", help: "Press Enter where the line should break.", rows: 2, limit: 160 },
      { key: "hero_text", label: "Text under the heading", rows: 2, limit: 400 },
    ],
  },
  { title: "Your story", fields: [{ key: "about_text", label: "About text", help: "Leave an empty line between paragraphs.", rows: 9, limit: 4000 }] },
  {
    title: "Contact and social pages",
    fields: [
      { key: "email", label: "Business email", type: "email" },
      { key: "facebook_url", label: "Facebook", help: "Leave a social address empty to hide it.", type: "url" },
      { key: "youtube_url", label: "YouTube", type: "url" },
      { key: "instagram_url", label: "Instagram", type: "url" },
    ],
  },
];

export function SettingsForm({ settings }: { settings: Settings }) {
  const [result, setResult] = useState<Result | null>(null);
  const [busy, save] = useSave((error) => setResult({ ok: false, error }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setResult(null);
    save(async () => setResult(await saveSettings(data)));
  };

  return (
    <form onSubmit={submit} onChange={() => setResult(null)} className="mt-6 space-y-6">
      {groups.map(({ title, fields }) => (
        <section key={title} className="rounded-2xl border border-line p-5 sm:p-7">
          <h2 className="text-lg font-semibold">{title}</h2>
          <div className="mt-4 space-y-5">
            {fields.map(({ key, label, help, rows, limit, type }) => (
              <label key={key} className="block">
                <span className="text-sm font-medium">{label}</span>
                {rows ? (
                  <textarea name={key} rows={rows} maxLength={limit} required defaultValue={settings[key]} className={inputClass} />
                ) : (
                  <input name={key} type={type ?? "text"} maxLength={limit} required={type !== "url"} defaultValue={settings[key]} className={inputClass} />
                )}
                {help && <span className="mt-1.5 block text-sm text-ink-soft">{help}</span>}
              </label>
            ))}
          </div>
        </section>
      ))}
      {result && <Notice tone={result.ok ? "good" : "problem"}>{result.ok ? "Saved. The website is updated." : result.error}</Notice>}
      <Button type="submit" busy={busy} className="min-w-40">
        Save settings
      </Button>
    </form>
  );
}
