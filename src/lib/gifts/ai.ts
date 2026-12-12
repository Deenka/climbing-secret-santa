import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { GiftIdea } from "@/lib/gifts/catalog";
import { describeRecipient, type Context, type Suggestion } from "@/lib/gifts/recommend";

/**
 * Asks Cloudflare Workers AI to pick and explain gift ideas. Free up to the
 * account's daily allowance; when that runs out (or anything else fails)
 * this returns undefined and the caller uses the catalog on its own.
 */

const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
/** Give up on the AI after this long and use the catalog, so nobody waits. */
const TIMEOUT_MS = 15_000;
/** How many catalog ideas the model chooses from. */
const SHORTLIST = 24;

export interface WorkersAi {
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
}

async function workersAi(): Promise<WorkersAi | undefined> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as { AI?: WorkersAi }).AI;
  } catch {
    return undefined;
  }
}

/**
 * The answer's shape. The pick count is fixed: without minItems the model
 * tends to answer with an empty list.
 */
const schema = (count: number) => ({
  type: "object",
  properties: {
    picks: {
      type: "array",
      minItems: count,
      maxItems: count,
      items: {
        type: "object",
        properties: { key: { type: "string" }, why: { type: "string" } },
        required: ["key", "why"],
      },
    },
    extra: {
      type: "object",
      properties: { title: { type: "string" }, why: { type: "string" }, price: { type: "number" } },
      required: ["title", "why", "price"],
    },
  },
  required: ["picks", "extra"],
});

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);

export interface AiResult {
  picks: { idea: GiftIdea; why: string }[];
  extra?: Suggestion;
}

/**
 * Lets the model choose `count` ideas from the top of `ranked` and write a
 * personal reason for each, plus one idea of its own. Only keys from the
 * shortlist are accepted, so it can't invent shop links.
 */
export async function aiPicks(
  context: Context,
  ranked: GiftIdea[],
  takenTitles: string[],
  count: number,
  binding?: WorkersAi,
): Promise<AiResult | undefined> {
  const ai = binding ?? (await workersAi());
  if (!ai || ranked.length === 0) return undefined;

  const shortlist = ranked.slice(0, SHORTLIST);
  const options = shortlist.map((idea) => `${idea.key} | ${idea.title} | ~£${idea.price} | ${idea.blurb}`).join("\n");

  const system = [
    "You help a Secret Santa in a group of rock climbers choose a present.",
    `Pick exactly ${count} different ideas from the OPTIONS list, using their exact keys.`,
    "Always include one Scavenger item (made from retired climbing rope) and one gym gift card if the list has them.",
    "For each, write one warm, specific sentence (max 25 words) on why this climber would love it, based on their style and wishlist.",
    "Then add one extra idea of your own that is not in the list and not already taken: something a climber would really use, within budget.",
    "Never suggest anything from the TAKEN list. Reply in English.",
  ].join(" ");

  const user = [
    describeRecipient(context.recipient),
    `Budget: ${context.budget.trim() || "none given"}.`,
    context.city.trim() ? `City: ${context.city.trim()}.` : "",
    takenTitles.length ? `TAKEN (other Santas already have these):\n${takenTitles.join("\n")}` : "",
    `OPTIONS (key | title | price | note):\n${options}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer within ${TIMEOUT_MS / 1000}s`)), TIMEOUT_MS);
    });
    const output = (await Promise.race([
      ai.run(MODEL, {
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_schema", json_schema: schema(count) },
        max_tokens: 700,
        temperature: 0.8,
      }),
      timeout,
    ]).finally(() => clearTimeout(timer))) as {
      response?: unknown;
      choices?: { message?: { content?: unknown } }[];
    };

    // Models answer either { response } or the OpenAI-style { choices: [{ message }] }.
    const body = output.response ?? output.choices?.[0]?.message?.content;
    const raw = typeof body === "string" ? JSON.parse(body) : body;
    if (!raw || typeof raw !== "object") throw new Error("empty answer");
    const parsed = raw as { picks?: { key?: unknown; why?: unknown }[]; extra?: { title?: unknown; why?: unknown; price?: unknown } };

    const byKey = new Map(shortlist.map((idea) => [idea.key, idea]));
    const seen = new Set<string>();
    const picks: AiResult["picks"] = [];
    for (const pick of parsed.picks ?? []) {
      const idea = typeof pick.key === "string" ? byKey.get(pick.key) : undefined;
      if (!idea || seen.has(idea.key)) continue;
      seen.add(idea.key);
      picks.push({ idea, why: typeof pick.why === "string" ? pick.why.slice(0, 240) : idea.blurb });
    }

    let extra: Suggestion | undefined;
    const e = parsed.extra;
    if (e && typeof e.title === "string" && e.title.trim() && typeof e.why === "string") {
      const title = e.title.trim().slice(0, 100);
      const key = `ai-${slug(title)}`;
      const duplicate =
        context.takenKeys.has(key) || takenTitles.some((taken) => taken.toLowerCase() === title.toLowerCase());
      if (!duplicate && key !== "ai-") {
        extra = {
          key,
          title,
          why: e.why.slice(0, 240),
          price: typeof e.price === "number" && e.price > 0 ? Math.round(e.price) : null,
          url: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(title)}`,
          source: "ai",
        };
      }
    }

    if (picks.length === 0) throw new Error("no usable picks in the answer");
    return { picks, extra };
  } catch (error) {
    // Out of free allowance, busy, or a reply that didn't parse: fall back quietly.
    console.warn("Workers AI gift ideas failed, using the catalog", (error as Error).message);
    return undefined;
  }
}
