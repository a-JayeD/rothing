import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/page-title";
import { SettingsForm } from "@/components/admin/settings-form";
import { storedSettings } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Website settings" };

export default async function SettingsPage() {
  return (
    <div className="max-w-3xl">
      <PageTitle title="Website settings" />
      <SettingsForm settings={await storedSettings()} />
    </div>
  );
}
