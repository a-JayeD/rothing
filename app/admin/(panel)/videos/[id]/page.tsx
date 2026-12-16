import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/admin/page-title";
import { VideoForm } from "@/components/admin/video-form";
import { allVideos } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Edit video" };

export default async function EditVideoPage({ params }: PageProps<"/admin/videos/[id]">) {
  const { id } = await params;
  const video = (await allVideos()).find((row) => row.id === id);
  if (!video) notFound();
  return (
    <div className="max-w-3xl">
      <PageTitle title="Edit video" />
      <VideoForm video={video} />
    </div>
  );
}
