/**
 * Creates the administrator account, or sets a new password for it if it already exists.
 *
 *   npm run admin:create -- you@example.com
 *
 * Only an account marked as admin here can use the dashboard. The mark lives in `app_metadata`, which
 * users cannot change themselves.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { scriptClient } from "./supabase";

const email = process.argv[2]?.trim().toLowerCase();
if (!email?.includes("@")) {
  console.error("Usage: npm run admin:create -- you@example.com");
  process.exit(1);
}
const supabase = scriptClient();

/** Asks without showing what is typed. */
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const input = createInterface({ input: process.stdin, output: silent, terminal: Boolean(process.stdin.isTTY) });
const lines = input[Symbol.asyncIterator]();
async function ask(question: string) {
  process.stdout.write(question);
  const { value } = await lines.next();
  process.stdout.write("\n");
  return String(value ?? "");
}

const password = await ask("Choose a password (at least 12 characters, not shown while typing): ");
const repeated = password.length >= 12 ? await ask("Type it again: ") : "";
input.close();
if (password.length < 12) {
  console.error("That password is too short. Nothing was changed.");
  process.exit(1);
}
if (password !== repeated) {
  console.error("The two passwords are different. Nothing was changed.");
  process.exit(1);
}

async function findUser() {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email);
    if (user || data.users.length < 200) return user;
  }
}

const existing = await findUser();
const { error } = existing
  ? await supabase.auth.admin.updateUserById(existing.id, { password, email_confirm: true, app_metadata: { ...existing.app_metadata, role: "admin" } })
  : await supabase.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role: "admin" } });
if (error) {
  console.error(`The account was not saved: ${error.message}`);
  process.exit(1);
}
console.log(existing ? "Password updated. This account is the administrator." : "Administrator created. You can sign in at /admin/login.");
