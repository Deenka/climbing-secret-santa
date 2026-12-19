import { fetchDayIdeaIndex, insertGiftIdeas, type Profile } from "@/lib/db";
import { aiPicks, type WorkersAi } from "@/lib/gifts/ai";
import type { GiftIdea } from "@/lib/gifts/catalog";
import {
  ensureMix,
  IDEAS_PER_ROUND,
  MAX_IDEAS_PER_GIVER,
  pickMix,
  rankCandidates,
  toSuggestion,
} from "@/lib/gifts/recommend";

/**
 * Adds a round of gift ideas for a giver's match on a day. Uses Workers AI
 * when it's available and the catalog otherwise. Ideas any other Santa got
 * that day are never repeated. The caller checks who is asking.
 */
export async function suggestGifts(
  dayId: string,
  giverId: string,
  context: { recipient: Profile; budget: string; city: string },
  ai?: WorkersAi,
): Promise<{ error?: string; saved: number; usedAi: boolean }> {
  const index = await fetchDayIdeaIndex(dayId, giverId);
  const mine = index.filter((idea) => idea.mine).length;
  const count = Math.min(IDEAS_PER_ROUND, MAX_IDEAS_PER_GIVER - mine);
  if (count <= 0) return { error: `That's ${MAX_IDEAS_PER_GIVER} ideas already. Pick one of those!`, saved: 0, usedAi: false };

  const { recipient } = context;
  const giftContext = {
    recipient: {
      wishlist: recipient.wishlist,
      styles: recipient.styles,
      level: recipient.level,
      hasAlready: recipient.hasAlready,
      about: recipient.about,
    },
    budget: context.budget,
    city: context.city,
    takenKeys: new Set(index.map((idea) => idea.key)),
  };
  const ranked = rankCandidates(giftContext);
  if (ranked.length === 0) {
    return { error: "No more fresh ideas left for this day. Try asking your own AI below.", saved: 0, usedAi: false };
  }

  const fromAi = await aiPicks(giftContext, ranked, index.map((idea) => idea.title), count, ai);
  const picks: { idea: GiftIdea; why?: string }[] = fromAi
    ? ensureMix(fromAi.picks, ranked, count)
    : pickMix(ranked, count).map((idea) => ({ idea }));
  const suggestions = picks.map((pick) => toSuggestion(pick.idea, pick.why));
  if (fromAi?.extra) suggestions.push(fromAi.extra);

  const saved = await insertGiftIdeas(dayId, giverId, suggestions);
  if (saved === 0) return { error: "Someone else just took those ideas. Tap again for new ones.", saved, usedAi: !!fromAi };
  return { saved, usedAi: !!fromAi };
}
