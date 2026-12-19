import { randomInt } from "node:crypto";
import { CATALOG, CLIMBING_STYLES, LEVELS, type ClimbingStyle, type GiftIdea, type Level } from "@/lib/gifts/catalog";
import { gymVoucherIdeas } from "@/lib/gifts/gyms";

/** How many ideas one "Suggest gifts" tap adds. */
export const IDEAS_PER_ROUND = 5;
/** Most ideas one Santa can have for one day, so nobody hoards the catalog. */
export const MAX_IDEAS_PER_GIVER = 15;

/** What we know about the person receiving the present. */
export interface Recipient {
  wishlist: string;
  styles: ClimbingStyle[];
  level: Level | "";
  hasAlready: string;
  /** What they wrote about themselves. */
  about?: string;
}

export interface Context {
  recipient: Recipient;
  /** The exchange's budget as typed, e.g. "£20" or "20-25". */
  budget: string;
  city: string;
  /** Keys already suggested to anyone on this day, so nobody gets the same idea twice. */
  takenKeys: Set<string>;
}

/** A chosen idea, with the reason shown to the Santa. */
export interface Suggestion {
  key: string;
  title: string;
  why: string;
  price: number | null;
  url: string | null;
  source: "catalog" | "ai";
}

/** The first number in the budget, e.g. "£20" → 20. Undefined when there isn't one. */
export function parseBudget(budget: string): number | undefined {
  const match = budget.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  const value = match ? Number(match[0]) : NaN;
  return value > 0 ? value : undefined;
}

const mentions = (text: string, words: string[]) => {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word));
};

export const isScavenger = (idea: Pick<GiftIdea, "brand">) => idea.brand === "Scavenger";
export const isGymVoucher = (idea: Pick<GiftIdea, "key">) => idea.key.startsWith("gym-");

/**
 * Every idea that fits this recipient and isn't taken yet, best first.
 * `jitter` adds a little randomness so two similar climbers get different lists.
 */
export function rankCandidates(context: Context, jitter: (max: number) => number = randomInt): GiftIdea[] {
  const { recipient, takenKeys } = context;
  const budget = parseBudget(context.budget);
  const ideas = [...CATALOG, ...gymVoucherIdeas(context.city)];

  const scored = ideas
    .filter((idea) => !takenKeys.has(idea.key))
    .filter((idea) => !idea.onlyIfKeyword || mentions(recipient.wishlist, idea.keywords))
    // Allow a little over budget: prices are rough and gift cards come in any amount.
    .filter((idea) => budget === undefined || idea.price <= budget * 1.3 || isGymVoucher(idea) || idea.key === "scav-gift-card")
    .map((idea) => {
      let score = jitter(100) / 100;
      if (mentions(recipient.wishlist, idea.keywords)) score += 4;
      if (recipient.hasAlready && mentions(recipient.hasAlready, idea.keywords)) score -= 6;
      if (idea.styles.includes("any")) score += 1;
      score += 1.5 * idea.styles.filter((style) => style !== "any" && recipient.styles.includes(style)).length;
      if (recipient.styles.length && !idea.styles.includes("any") && !idea.styles.some((s) => recipient.styles.includes(s as ClimbingStyle))) {
        score -= 3;
      }
      if (recipient.level && idea.levels && !idea.levels.includes(recipient.level)) score -= 2;
      if (budget !== undefined && idea.price >= budget * 0.4 && idea.price <= budget * 1.1) score += 1;
      // A named local gym beats the generic "their own gym" card.
      if (idea.key === "gym-their-own") score -= 2;
      return { idea, score };
    });

  return scored.sort((a, b) => b.score - a.score).map((entry) => entry.idea);
}

/**
 * Picks `count` ideas from ranked candidates: always one Scavenger piece and
 * one gym gift card when any are left, the rest the best matches, with at
 * most two Scavenger pieces in a round.
 */
export function pickMix(ranked: GiftIdea[], count = IDEAS_PER_ROUND): GiftIdea[] {
  const picks: GiftIdea[] = [];
  const add = (idea: GiftIdea | undefined) => {
    if (idea && !picks.includes(idea) && picks.length < count) picks.push(idea);
  };
  add(ranked.find(isScavenger));
  add(ranked.find(isGymVoucher));
  for (const idea of ranked) {
    if (picks.length >= count) break;
    if (isScavenger(idea) && picks.filter(isScavenger).length >= 2) continue;
    if (isGymVoucher(idea)) continue;
    add(idea);
  }
  return picks;
}

export function toSuggestion(idea: GiftIdea, why?: string): Suggestion {
  return {
    key: idea.key,
    title: idea.title,
    why: why?.trim() || idea.blurb,
    price: idea.price,
    url: idea.url ?? null,
    source: "catalog",
  };
}

const styleLabels = (styles: ClimbingStyle[]) =>
  styles.map((id) => CLIMBING_STYLES.find((style) => style.id === id)?.label ?? id).join(", ");

const levelLabel = (level: Level | "") => LEVELS.find((option) => option.id === level)?.label ?? "";

/** The recipient described in plain words, without their name or handle. */
export function describeRecipient(recipient: Recipient): string {
  return [
    recipient.styles.length ? `Climbs: ${styleLabels(recipient.styles)}.` : "Climbing style: unknown.",
    levelLabel(recipient.level) ? `Level: ${levelLabel(recipient.level)}.` : "",
    recipient.wishlist ? `Their wishlist: ${recipient.wishlist}` : "No wishlist.",
    recipient.hasAlready ? `Already has / doesn't want: ${recipient.hasAlready}` : "",
    recipient.about ? `About them, in their words: ${recipient.about}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * A ready-made prompt to paste into any AI assistant (ChatGPT, Claude,
 * Meta AI…). It carries no names, emails or handles.
 */
export function buildOwnAiPrompt(context: Context, takenTitles: string[]): string {
  const budget = context.budget.trim() || "no fixed budget";
  return [
    "I'm the Secret Santa for a friend from my climbing group. Suggest 5 gift ideas that are really relevant for a climber.",
    "",
    describeRecipient(context.recipient),
    `Budget: ${budget}.`,
    context.city.trim() ? `We climb in ${context.city.trim()}.` : "",
    "",
    "Please include:",
    "- at least one piece from Scavenger (madebyscavenger.com), who make things from retired climbing rope and gear;",
    context.city.trim()
      ? `- a gift card for a climbing gym in ${context.city.trim()}, naming a real gym that sells them;`
      : "- a gift card for a climbing gym;",
    "- ideas that fit their style of climbing and the budget.",
    takenTitles.length
      ? `\nOther Santas in our group already have these ideas, so suggest different ones:\n${takenTitles.map((t) => `- ${t}`).join("\n")}`
      : "",
    "",
    "For each idea give: what it is, roughly what it costs, and one line on why this climber would love it.",
  ]
    .filter((line, index, lines) => line !== "" || lines[index - 1] !== "")
    .join("\n")
    .trim();
}

/**
 * Makes sure a round has a Scavenger piece and a gym gift card when any are
 * still free, swapping out the AI's last ordinary picks if it skipped them.
 */
export function ensureMix(
  picks: { idea: GiftIdea; why?: string }[],
  ranked: GiftIdea[],
  count = IDEAS_PER_ROUND,
): { idea: GiftIdea; why?: string }[] {
  const result = picks.slice(0, count);
  const used = new Set(result.map((pick) => pick.idea.key));
  const ensure = (test: (idea: GiftIdea) => boolean) => {
    if (result.some((pick) => test(pick.idea))) return;
    const missing = ranked.find((idea) => test(idea) && !used.has(idea.key));
    if (!missing) return;
    if (result.length < count) {
      result.push({ idea: missing });
    } else {
      // Replace the last pick that is neither Scavenger nor a gym card.
      for (let i = result.length - 1; i >= 0; i--) {
        if (!isScavenger(result[i].idea) && !isGymVoucher(result[i].idea)) {
          used.delete(result[i].idea.key);
          result[i] = { idea: missing };
          break;
        }
      }
    }
    used.add(missing.key);
  };
  ensure(isScavenger);
  ensure(isGymVoucher);
  return result;
}
