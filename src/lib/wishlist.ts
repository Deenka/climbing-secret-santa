/** One wish from a wishlist, with a stable key for "I'll get this" claims. */
export interface WishItem {
  key: string;
  text: string;
}

const BULLET = /^\s*(?:[-*•–·]|\d+[.)])\s*/;

/**
 * Splits a free-text wishlist into items: one per line, or, when it's all
 * on one line, one per comma or semicolon. Bullets and numbers are dropped.
 */
export function wishlistItems(wishlist: string): WishItem[] {
  const lines = wishlist
    .split(/\r?\n/)
    .map((line) => line.replace(BULLET, "").trim())
    .filter(Boolean);
  const parts = lines.length === 1 ? lines[0].split(/[;,]/) : lines.flatMap((line) => line.split(";"));
  const seen = new Set<string>();
  const items: WishItem[] = [];
  for (const raw of parts) {
    const text = raw.replace(BULLET, "").trim();
    const key = wishKey(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    items.push({ key, text });
    if (items.length >= 30) break;
  }
  return items;
}

/** The same wish written with different spacing or case gets the same key. */
export function wishKey(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 200);
}
