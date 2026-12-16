import type { Metadata } from "next";
import { ImageManager } from "@/components/admin/image-manager";
import { PageTitle } from "@/components/admin/page-title";
import { storedSettings, uploadedImages } from "@/lib/admin-data";

export const metadata: Metadata = { title: "Website images" };

export default async function ImagesPage() {
  const [{ hero_images, creator_image, background_image }, uploaded] = await Promise.all([storedSettings(), uploadedImages()]);
  return (
    <>
      <PageTitle title="Website images" text="Changes appear on the website straight away." />
      <ImageManager choices={{ hero_images, creator_image, background_image }} uploaded={uploaded} />
    </>
  );
}
