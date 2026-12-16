import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // Boundary files are read from disk on the server, so they must travel with the deployment.
  outputFileTracingIncludes: {
    "/": ["./data/geo/regions.json", "./data/preview-videos.json"],
    "/admin/**/*": ["./data/geo/*.json"],
  },
  images: {
    remotePatterns: supabaseUrl ? [new URL("/storage/v1/object/public/media/**", supabaseUrl)] : [],
    minimumCacheTTL: 2_678_400,
    // Lets `npm run dev` show images from a Supabase instance running on this computer.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      { source: "/geo/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
    ];
  },
};

export default nextConfig;
