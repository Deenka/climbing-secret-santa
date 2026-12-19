// The Cloudflare Worker: OpenNext's Next.js app, plus a daily cron trigger
// that sends the "tomorrow" reminder emails (src/app/api/cron/reminders).
// wrangler.jsonc points here instead of at .open-next/worker.js.
import { default as handler } from "./.open-next/worker.js";

const worker = {
  fetch: handler.fetch,

  async scheduled(_event, env, ctx) {
    const request = new Request("https://cron.internal/api/cron/reminders", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    ctx.waitUntil(
      handler.fetch(request, env, ctx).then(async (response) => {
        console.log("Reminders:", response.status, await response.text());
      }),
    );
  },
};

export default worker;

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
