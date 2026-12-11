import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is rendered per request (they read the sign-in cookie and live
// data), so no incremental cache is needed.
export default defineCloudflareConfig({});
