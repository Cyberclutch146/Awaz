import type { NextConfig } from "next";
// Straight from the file: this one is read before the packages are.
import { mapService } from "../../packages/shared/src/map";

const dev = process.env.NODE_ENV === "development";
const api = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";
const e = process.env;
const map = mapService(e.NEXT_PUBLIC_MAP_TILES, e.NEXT_PUBLIC_MAP_CREDIT, e.NEXT_PUBLIC_MAP_ZOOM);
if (e.NEXT_PUBLIC_BUILD === "production" && !/^https:|^http:\/\/localhost(:|$)/.test(api)) throw new Error("A production build needs NEXT_PUBLIC_API_URL, with https");

// The link in the address is the only key to an incident: no other site may frame the page or read the whole address.
const policy = [
  "default-src 'self'",
  // Next writes small scripts into the page itself, and a page made ahead of time cannot carry a nonce.
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${map?.origin ?? ""}`.trim(),
  `connect-src 'self' ${api}${dev ? " ws:" : ""}`.trim(),
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const headers = [
  { key: "Content-Security-Policy", value: policy },
  // The map's tile server asks to know which site it is, so it gets the site's name and nothing more.
  { key: "Referrer-Policy", value: "strict-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  transpilePackages: ["@awaz/shared"],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
