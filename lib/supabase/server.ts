import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isConfigured, supabaseKey, supabaseUrl } from "./config";

/** Anonymous client for public pages. It carries no session, so those pages can be cached for everyone. */
export const publicClient = () => createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false } });

async function sessionClient() {
  const store = await cookies();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; proxy.ts refreshes the session for them.
        }
      },
    },
  });
}

/** The signed-in administrator, checked with the auth server, or null. */
export const currentAdmin = cache(async () => {
  if (!isConfigured) return null;
  const supabase = await sessionClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.app_metadata?.role === "admin" ? { supabase, email: data.user.email ?? "" } : null;
});

/**
 * Every admin page and every admin action starts with this. The returned client acts as the signed-in
 * user, so the database rules check the same thing a second time.
 */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function authClient() {
  return sessionClient();
}
