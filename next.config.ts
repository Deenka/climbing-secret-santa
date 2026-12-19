import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` the Cloudflare bindings from wrangler.jsonc (Workers AI).
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  // Session photos are shrunk in the browser to about 1280px, which can
  // still pass 1 MB as base64.
  experimental: {
    serverActions: { bodySizeLimit: "2mb" },
  },
  // Basic browser protections for every page.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=(), payment=(), usb=()" },
        ],
      },
    ];
  },
  // Cache Components and partial prefetching stay off: the Cloudflare adapter
  // (OpenNext) can't serve them yet, and every page here is rendered per
  // request anyway. See https://github.com/opennextjs/opennextjs-cloudflare/pull/1318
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
