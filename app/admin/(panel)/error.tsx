"use client";

import { Button, Notice } from "@/components/admin/ui";

export default function PanelError({ retry }: { error: Error; retry: () => void }) {
  return (
    <div className="max-w-xl space-y-4">
      <Notice tone="problem">This page could not be loaded. Supabase may be busy, paused, or not fully set up (has supabase/schema.sql been run?).</Notice>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
