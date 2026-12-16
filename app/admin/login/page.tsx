import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { defaultSettings } from "@/lib/settings";
import { isConfigured } from "@/lib/supabase/config";
import { currentAdmin } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="relative hidden lg:block">
        <Image src={defaultSettings.hero_images[0]} alt="" fill sizes="55vw" preload className="object-cover" />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <p className="text-3xl font-bold tracking-tight text-forest">RoThing</p>
          {isConfigured ? (
            <>
              <h1 className="mt-8 text-xl font-semibold">Sign in to your dashboard</h1>
              <LoginForm />
            </>
          ) : (
            <>
              <h1 className="mt-8 text-xl font-semibold">Connect Supabase to use the dashboard</h1>
              <p className="mt-3 text-ink-soft">
                The website is showing its preview data. To add videos and change images, create a Supabase project and fill in <code>.env.local</code>. The steps are in <code>README.md</code>.
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
