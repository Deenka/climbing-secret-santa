import { randomBytes, randomInt } from "node:crypto";
import { MIN_PARTICIPANTS } from "@/lib/rules";

export { MIN_PARTICIPANTS };

export interface Pair {
  giverId: string;
  receiverId: string;
}

/**
 * Randomly matches everyone into one gift circle: shuffle the list, then each
 * person gives to the next one, and the last gives to the first.
 *
 * One big circle means nobody draws themselves and no two people simply swap
 * presents. The shuffle uses a cryptographic random source, so nobody can
 * predict or steer the result.
 */
export function drawPairs(ids: readonly string[], pick: (max: number) => number = randomInt): Pair[] {
  if (new Set(ids).size !== ids.length) throw new Error("Each participant must appear once.");
  if (ids.length < MIN_PARTICIPANTS) throw new Error(`A draw needs at least ${MIN_PARTICIPANTS} people.`);

  // Fisher–Yates shuffle.
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }

  return order.map((giverId, i) => ({ giverId, receiverId: order[(i + 1) % order.length] }));
}

/**
 * Cleans up an Instagram handle as typed: drops a leading @ or a profile URL
 * and lowercases it. Returns null if it can't be a valid handle (letters,
 * digits, dots and underscores, at most 30 characters).
 */
export function normalizeInstagram(input: string): string | null {
  let handle = input.trim();
  const fromUrl = handle.match(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([^/?#]+)/i);
  if (fromUrl) handle = fromUrl[1];
  handle = handle.replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(handle)) return null;
  if (handle.startsWith(".") || handle.endsWith(".") || handle.includes("..")) return null;
  return handle;
}

/** A random, hard-to-guess code for an invite link, e.g. "k7m2q9xw4p". */
export function newInviteCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(10), (byte) => alphabet[byte % alphabet.length]).join("");
}
