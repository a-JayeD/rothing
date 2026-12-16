import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/page-title";
import { VideoList } from "@/components/admin/video-list";
import { allVideos } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Manage videos" };

export default async function VideosPage() {
  const videos = await allVideos();
  // The ones that need attention come first; sorting keeps the newest-first order within each half.
  videos.sort((a, b) => Number(b.needs_location_check) - Number(a.needs_location_check));
  return (
    <>
      <PageTitle title="Manage videos" add />
      <VideoList videos={videos} />
    </>
  );
}
