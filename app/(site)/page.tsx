import type { Metadata } from "next";
import { ExplorerProvider } from "@/components/explorer";
import { MapSection } from "@/components/map/map-section";
import { About } from "@/components/site/about";
import { Contact } from "@/components/site/contact";
import { Header } from "@/components/site/header";
import { Hero } from "@/components/site/hero";
import { SocialLinks } from "@/components/site/social";
import { Videos } from "@/components/site/videos";
import { getExplore, getSettings } from "@/lib/data";
import type { Settings } from "@/lib/settings";
import { siteUrl } from "@/lib/site-url";

// Served from cache. Saving anything in the dashboard refreshes it straight away; the hourly refresh
// only picks up changes made directly in the database.
export const revalidate = 3600;

const socialLinks = (settings: Settings) => [settings.facebook_url, settings.youtube_url, settings.instagram_url].filter(Boolean);

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const title = `${settings.brand_name} | ${settings.tagline}`;
  const description = `${settings.hero_text} Explore rural Bangladesh on an interactive 3D map of ${settings.brand_name}'s travel videos.`;
  const image = `/_next/image?url=${encodeURIComponent(settings.hero_images[0])}&w=1200&q=75`;
  return {
    title,
    description,
    keywords: ["RoThing", "বাংলাদেশ ভ্রমণ", "গ্রামবাংলা", "Bangladesh travel", "rural Bangladesh", "village life", "travel map"],
    alternates: { canonical: "/" },
    openGraph: { type: "website", url: "/", siteName: settings.brand_name, title, description, locale: "bn_BD", alternateLocale: "en_US", images: [{ url: image, alt: settings.tagline }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function HomePage() {
  const [explore, settings] = await Promise.all([getExplore(), getSettings()]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: settings.brand_name, url: siteUrl.href, inLanguage: "bn-BD" },
      { "@type": "Organization", name: settings.brand_name, url: siteUrl.href, slogan: settings.tagline, email: settings.email, sameAs: socialLinks(settings) },
    ],
  };
  return (
    <ExplorerProvider explore={explore}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Header brand={settings.brand_name} />
      <main>
        <Hero images={settings.hero_images} heading={settings.hero_heading} text={settings.hero_text} />
        <MapSection />
        <Videos />
        <About portrait={settings.creator_image} brand={settings.brand_name} text={settings.about_text}>
          <SocialLinks settings={settings} />
        </About>
      </main>
      <Contact settings={settings} />
    </ExplorerProvider>
  );
}
