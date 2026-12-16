import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/page-title";
import { VideoForm } from "@/components/admin/video-form";

export const metadata: Metadata = { title: "Add a video" };

export default function NewVideoPage() {
  return (
    <div className="max-w-3xl">
      <PageTitle title="Add a video" text="Two links are enough. The place, title and cover are found for you." />
      <VideoForm />
    </div>
  );
}
