import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalVideoUrl, readPreview, titleFromCaption } from "../lib/facebook";
import { isMapsHost, parseMapsUrl, resolveMapsLink } from "../lib/maps-link";

const parse = (url: string) => parseMapsUrl(new URL(url));

test("uses the pin, not the screen centre", () => {
  const pin = parse(
    "https://www.google.com/maps/place/Raniganj+Bazar,+Ranigong+Bazar+Road/@24.0715318,90.5872449,8634m/data=!3m1!1e3!4m6!3m5!1s0x37542b0d4516cc8d:0x47668ab909eb705b!8m2!3d24.072408!4d90.6307807!16s%2Fg%2F11cknfw6g5?entry=tts",
  );
  assert.deepEqual(pin, { latitude: 24.072408, longitude: 90.6307807, name: "Raniganj Bazar, Ranigong Bazar Road", exact: true });
});

test("decodes Bangla place names", () => {
  const pin = parse(
    "https://www.google.com/maps/place/%E0%A6%95%E0%A6%AC%E0%A6%BF%E0%A6%B0+%E0%A6%AC%E0%A6%BE%E0%A6%9C%E0%A6%BE%E0%A6%B0/@24.1120552,90.6102833,3384m/data=!8m2!3d24.1131527!4d90.6172672",
  );
  assert.equal(pin?.name, "কবির বাজার");
});

test("reads dropped pins from search, place and query links", () => {
  for (const url of [
    "https://www.google.com/maps/search/24.102420,+90.705351/data=!18m1!1e1?entry=tts",
    "https://www.google.com/maps/place/24.102420,90.705351",
    "https://maps.google.com/?q=24.102420,90.705351",
    "https://www.google.com/maps?q=loc:24.102420,90.705351",
    "https://www.google.com/maps/search/?api=1&query=24.102420%2C90.705351",
  ]) {
    assert.deepEqual(parse(url), { latitude: 24.10242, longitude: 90.705351, name: null, exact: true }, url);
  }
});

test("does not use coordinates as a place name", () => {
  const pin = parse(`https://www.google.com/maps/place/24%C2%B006'08.7%22N+90%C2%B042'19.3%22E/@24.1,90.6,17z/data=!3d24.102417!4d90.705361`);
  assert.equal(pin?.name, null);
  assert.equal(pin?.latitude, 24.102417);
});

test("a view without a pin is not exact", () => {
  assert.equal(parse("https://www.google.com/maps/@24.1,90.6,15z")?.exact, false);
});

test("routes, names and nonsense give no pin", () => {
  assert.equal(parse("https://www.google.com/maps/dir/24.1,90.6/24.2,90.7/"), null);
  assert.equal(parse("https://www.google.com/maps?q=Kapasia+Bazar&ftid=0x3755d500572b0a7d:0xcfc3a88a8934922"), null);
  assert.equal(parse("https://www.google.com/maps/search/124.1,+90.6/"), null);
  assert.equal(parse("https://www.google.com/maps?q=0,0"), null);
});

test("only Google hosts are contacted", async () => {
  assert.ok(isMapsHost("maps.app.goo.gl") && isMapsHost("www.google.com.bd"));
  for (const host of ["google.com.evil.io", "evilgoogle.com", "169.254.169.254", "localhost", "maps.app.goo.gl.evil.io"]) {
    assert.equal(isMapsHost(host), false, host);
  }
  await assert.rejects(resolveMapsLink("http://169.254.169.254/latest/meta-data"), /not a Google Maps link/);
  await assert.rejects(resolveMapsLink("https://www.google.com:8080/maps"), /not a Google Maps link/);
  await assert.rejects(resolveMapsLink("not a link"), /not a Google Maps link/);
});

test("Facebook links become a player address", () => {
  const canonical = (url: string) => canonicalVideoUrl(new URL(url));
  const expected = "https://www.facebook.com/reel/1823713118852512/";
  assert.equal(canonical("https://www.facebook.com/reel/1823713118852512/?rdid=x"), expected);
  assert.equal(canonical("https://www.facebook.com/rothingofficial/videos/some-title/1823713118852512/"), expected);
  assert.equal(canonical("https://www.facebook.com/watch/?v=1823713118852512"), expected);
  assert.equal(canonical("https://www.facebook.com/login/?next=https%3A%2F%2Fwww.facebook.com%2Freel%2F1823713118852512%2F"), expected);
  assert.equal(canonical("https://www.facebook.com/share/v/19ixj6T6F4/"), null);
});

test("titles drop the place and tagline", () => {
  assert.equal(titleFromCaption("আড়াল বাজারের গ্রামীণ পরিবেশ | কাপাসিয়া, গাজীপুর | বাংলাদেশ কত সুন্দর | RoThing"), "আড়াল বাজারের গ্রামীণ পরিবেশ");
  assert.equal(titleFromCaption("গ্রামে কেন যাওয়া উচিত?  বাংলাদেশ কেন সুন্দর | RoThing"), "গ্রামে কেন যাওয়া উচিত?");
  assert.equal(titleFromCaption("   "), null);
});

test("a login wall is not mistaken for a video", () => {
  assert.deepEqual(readPreview('<meta property="og:title" content="Log in to Facebook" />'), { title: null, coverUrl: null });
  assert.deepEqual(
    readPreview('<meta property="og:type" content="video.other" /><meta property="og:description" content="&#x9ac;&#x9be; &amp; co | RoThing" /><meta property="og:image" content="https://a.fbcdn.net/x.jpg?a=1&amp;b=2" />'),
    { title: "বা & co", coverUrl: "https://a.fbcdn.net/x.jpg?a=1&b=2" },
  );
});
