/**
 * Runs supabase/schema.sql in an in-memory Postgres and checks who may do what. Supabase's own parts
 * (its roles, auth.jwt() and the storage tables) are imitated here just closely enough for the rules.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();

before(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    grant usage on schema public to anon, authenticated, service_role;
    -- Supabase opens every new table in "public" to these roles, so the schema has to close them again.
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    create schema auth; grant usage on schema auth to anon, authenticated, service_role;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create schema storage; grant usage on schema storage to anon, authenticated, service_role;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated, service_role;
  `);
  const schema = readFileSync("supabase/schema.sql", "utf8");
  await db.exec(schema);
  await db.exec(schema); // The file says it is safe to run again.
  await db.exec(`
    insert into public.videos (title, video_url, maps_url, latitude, longitude, district, upazila, is_published, needs_location_check) values
      ('public', 'https://www.facebook.com/a', 'https://maps.app.goo.gl/a', 24.1, 90.6, 'Gazipur', 'Kapasia', true, false),
      ('draft', 'https://www.facebook.com/b', 'https://maps.app.goo.gl/b', 24.1, 90.6, 'Gazipur', 'Kapasia', false, false),
      ('lost', 'https://www.facebook.com/c', 'https://maps.app.goo.gl/c', null, null, null, null, true, true);
    insert into public.site_settings (key, value) values ('tagline', '"hello"'), ('private_note', '"secret"');
    insert into storage.objects (bucket_id, name) values ('media', 'site/a.jpg'), ('other', 'x.jpg');
  `);
});

const visitor = { role: "anon" };
const member = { role: "authenticated", app_metadata: { provider: "email" } };
// `user_metadata` is the part of an account its owner can edit, so it must count for nothing.
const pretender = { role: "authenticated", app_metadata: {}, user_metadata: { role: "admin", app_metadata: { role: "admin" } } };
const admin = { role: "authenticated", app_metadata: { role: "admin" } };
const outsiders = { visitor, member, pretender };

/** Runs one statement as the given person and undoes it afterwards. */
async function as(claims: { role: string }, sql: string) {
  await db.exec("begin");
  try {
    await db.exec(`set local role ${claims.role}`);
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const { rows, affectedRows } = await db.query<Record<string, unknown>>(sql);
    return { rows, changed: affectedRows ?? 0 };
  } finally {
    await db.exec("rollback");
  }
}
const refused = /row-level security|permission denied/;
const insertVideo = `insert into public.videos (title, video_url, maps_url, latitude, longitude, district, upazila)
  values ('x', 'https://www.facebook.com/x', 'https://maps.app.goo.gl/x', 24, 90, 'Gazipur', 'Kapasia')`;

for (const [name, claims] of Object.entries(outsiders)) {
  test(`${name}: sees only published, located videos and public settings`, async () => {
    assert.deepEqual((await as(claims, "select title from public.videos")).rows, [{ title: "public" }]);
    assert.deepEqual((await as(claims, "select key from public.site_settings")).rows, [{ key: "tagline" }]);
  });

  test(`${name}: cannot add, change or delete anything`, async () => {
    await assert.rejects(as(claims, insertVideo), refused);
    await assert.rejects(as(claims, "insert into public.site_settings (key, value) values ('email', '\"x\"')"), refused);
    for (const sql of [
      "update public.videos set title = 'changed'",
      "delete from public.videos",
      "update public.site_settings set value = '\"changed\"'",
      "delete from public.site_settings",
    ]) {
      // Either the table is closed to them, or the rules leave them no row to touch.
      const changed = await as(claims, sql).then((result) => result.changed, (error: Error) => (assert.match(error.message, refused), 0));
      assert.equal(changed, 0, sql);
    }
  });

  test(`${name}: cannot list, upload, replace or delete images`, async () => {
    assert.equal((await as(claims, "select * from storage.objects")).rows.length, 0);
    await assert.rejects(as(claims, "insert into storage.objects (bucket_id, name) values ('media', 'site/b.jpg')"), refused);
    assert.equal((await as(claims, "update storage.objects set name = 'site/z.jpg'")).changed, 0);
    assert.equal((await as(claims, "delete from storage.objects")).changed, 0);
  });

  test(`${name}: cannot empty the tables`, async () => {
    await assert.rejects(as(claims, "truncate public.videos"), refused);
    await assert.rejects(as(claims, "truncate public.site_settings"), refused);
  });
}

test("admin: sees and manages everything in the two tables", async () => {
  assert.equal((await as(admin, "select * from public.videos")).rows.length, 3);
  assert.equal((await as(admin, insertVideo)).changed, 1);
  assert.equal((await as(admin, "update public.videos set is_published = false")).changed, 3);
  assert.equal((await as(admin, "delete from public.videos")).changed, 3);
  const upsert = "insert into public.site_settings (key, value) values ('tagline', '\"new\"'), ('email', '\"a@b.co\"') on conflict (key) do update set value = excluded.value";
  assert.equal((await as(admin, upsert)).changed, 2);
});

test("admin: manages files in the website's own bucket and in no other", async () => {
  assert.equal((await as(admin, "insert into storage.objects (bucket_id, name) values ('media', 'site/b.jpg')")).changed, 1);
  assert.equal((await as(admin, "delete from storage.objects")).changed, 1);
  await assert.rejects(as(admin, "insert into storage.objects (bucket_id, name) values ('other', 'b.jpg')"), refused);
});

test("a video without a confirmed place must be flagged, and links must be https", async () => {
  const add = (columns: string, values: string) => as(admin, `insert into public.videos (title, video_url, maps_url${columns}) values ('x', 'https://www.facebook.com/x', 'https://maps.app.goo.gl/x'${values})`);
  await assert.rejects(add("", ""), /location_is_known_or_flagged/);
  assert.equal((await add(", needs_location_check", ", true")).changed, 1);
  await assert.rejects(as(admin, "update public.videos set video_url = 'javascript:alert(1)'"), /check constraint/);
  await assert.rejects(as(admin, "update public.videos set embed_url = 'https://evil.example/'"), /check constraint/);
});
