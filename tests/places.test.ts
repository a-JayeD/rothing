import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { findArea, loadRegions } from "../lib/regions";
import { parseVideoList } from "../lib/video-list";

test("coordinates land in the right district and upazila", async () => {
  const cases: [number, number, string, string][] = [
    [24.1131755, 90.6004967, "Gazipur", "Kapasia"],
    [23.9644781, 90.5730713, "Gazipur", "Kaliganj"],
    [23.9428377, 90.4884015, "Gazipur", "Gazipur City Corporation"],
    [24.0470751, 90.6804573, "Narsingdi", "Shibpur"],
    [24.3065, 91.7296, "Moulvibazar", "Sreemangal"],
    [21.4272, 91.9702, "Cox's Bazar", "Coxs Bazar Sadar"],
  ];
  for (const [lat, lng, district, upazila] of cases) {
    const area = await findArea(lat, lng);
    assert.equal(area?.district, district, `${lat},${lng}`);
    assert.equal(area?.name, upazila, `${lat},${lng}`);
  }
});

test("places outside Bangladesh are rejected", async () => {
  assert.equal(await findArea(22.5726, 88.3639), null); // Kolkata
  assert.equal(await findArea(23.8315, 91.2868), null); // Agartala, a few km over the border
  assert.equal(await findArea(51.5, -0.12), null);
});

test("every area has a Bangla name, centre and bounds", async () => {
  const { districts, upazilas } = await loadRegions();
  assert.equal(districts.length, 64);
  assert.equal(upazilas.length, 507);
  const names = new Set(districts.map((d) => d.name));
  for (const region of [...districts, ...upazilas]) {
    assert.match(region.bn, /[\u0980-\u09FF]/, region.name);
    assert.equal(region.center.length, 2, region.name);
    const [w, s, e, n] = region.bounds;
    assert.ok(w <= region.center[0] && region.center[0] <= e && s <= region.center[1] && region.center[1] <= n, region.name);
  }
  assert.ok(upazilas.every((u) => names.has(u.district)));
  assert.equal(new Set(upazilas.map((u) => `${u.district}/${u.name}`)).size, upazilas.length);
});

test("the supplied list is read in full, repeats included", () => {
  const entries = parseVideoList(readFileSync("rothing.txt", "utf8"));
  assert.equal(entries.length, 23);
  assert.ok(entries.every((entry) => entry.videoUrl && entry.mapsUrl));
  assert.equal(entries.filter((entry) => entry.mapsUrl === "https://maps.app.goo.gl/ZpgEixGG7wWs6xxX7").length, 4);
});

test("lists without labels and with links in either order also work", () => {
  const entries = parseVideoList("https://fb.watch/a\nhttps://maps.app.goo.gl/b\nhttps://maps.app.goo.gl/c\nhttps://fb.watch/d\n\nnote\nhttps://fb.watch/e");
  assert.deepEqual(entries.map(({ videoUrl, mapsUrl }) => [videoUrl, mapsUrl]), [
    ["https://fb.watch/a", "https://maps.app.goo.gl/b"],
    ["https://fb.watch/d", "https://maps.app.goo.gl/c"],
    ["https://fb.watch/e", null],
  ]);
});
