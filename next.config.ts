import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// Gives `next dev` the Cloudflare bindings from wrangler.jsonc (Workers AI).
initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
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
