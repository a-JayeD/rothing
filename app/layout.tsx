import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/site-url";
import { hind, manrope, tiro, tiroLatin } from "./fonts";
import "./globals.css";


export const metadata: Metadata = { metadataBase: siteUrl };
export const viewport: Viewport = { themeColor: "#234b35", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className={`${manrope.variable} ${hind.variable} ${tiro.variable} ${tiroLatin.variable}`} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
