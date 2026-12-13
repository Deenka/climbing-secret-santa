import { normalizeCity } from "@/lib/gifts/gyms";

/**
 * Gym names suggested when the organizer picks where a day happens. Only
 * suggestions: any gym can be typed in.
 */
const SUGGESTIONS: Record<string, string[]> = {
  london: [
    "The Castle Climbing Centre",
    "Climbing District Bermondsey",
    "VauxWall East",
    "VauxWall West",
    "Mile End Climbing Wall",
    "Harrowall",
    "Westway Climbing Centre",
    "Stronghold",
    "Yonder",
    "The Reach",
    "Hackney Wick Boulder Project",
  ],
};

/** The group's own gyms first, then well-known gyms in its city. */
export function gymSuggestions(city: string, groupGyms: string[]): string[] {
  const seen = new Set<string>();
  return [...groupGyms, ...(SUGGESTIONS[normalizeCity(city)] ?? [])].filter((gym) => {
    const key = gym.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
