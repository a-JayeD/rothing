/**
 * Reads a plain text list of videos. Entries are separated by a line such as "video12:" or a blank
 * line, and the two links can come in either order. Entries are never merged or de-duplicated.
 */
export type ListEntry = { label: string; videoUrl: string | null; mapsUrl: string | null };

export function parseVideoList(text: string): ListEntry[] {
  const entries: ListEntry[] = [];
  let current: ListEntry | null = null;
  const start = (label: string) => {
    current = { label, videoUrl: null, mapsUrl: null };
    entries.push(current);
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const url = line.match(/https?:\/\/\S+/)?.[0];
    if (!url) {
      if (line) start(line.replace(/:$/, ""));
      else current = null;
      continue;
    }
    const key = /goo\.gl|google\./i.test(url) ? "mapsUrl" : "videoUrl";
    const open = current as ListEntry | null;
    if (!open || open[key]) start(`entry ${entries.length + 1}`);
    current![key] = url;
  }
  return entries.filter((entry) => entry.videoUrl || entry.mapsUrl);
}
