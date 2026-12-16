import localFont from "next/font/local";

// Served from this repository rather than fetched from Google during the build, so a network hiccup
// can never ship the site without its typefaces. All three are under the SIL Open Font License.
// Next.js reads these options at build time, so they have to be written out in full.

export const manrope = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "400 800",
  variable: "--font-manrope",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215" }],
});

export const hind = localFont({
  src: [
    { path: "./fonts/hind-siliguri-bengali-400.woff2", weight: "400" },
    { path: "./fonts/hind-siliguri-bengali-500.woff2", weight: "500" },
    { path: "./fonts/hind-siliguri-bengali-600.woff2", weight: "600" },
  ],
  variable: "--font-hind",
  declarations: [{ prop: "unicode-range", value: "U+0951-0952, U+0964-0965, U+0980-09FE, U+200C-200D, U+20B9, U+25CC" }],
  adjustFontFallback: false,
});

export const tiro = localFont({ src: "./fonts/tiro-bangla-bengali.woff2", weight: "400", variable: "--font-tiro", declarations: [{ prop: "unicode-range", value: "U+0951-0952, U+0964-0965, U+0980-09FE, U+200C-200D, U+20B9, U+25CC" }], adjustFontFallback: false });
export const tiroLatin = localFont({ src: "./fonts/tiro-bangla-latin.woff2", weight: "400", variable: "--font-tiro-latin", declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215" }], preload: false });
