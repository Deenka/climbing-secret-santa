/** Shared class names, so forms and buttons look the same everywhere. */

export const inputClass =
  "mt-1.5 w-full rounded-lg border border-line-strong bg-field px-3 py-2 text-base text-ink placeholder:text-muted outline-none focus:border-gift focus:ring-2 focus:ring-gift/30";

export const primaryButton =
  "glow-button rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50 disabled:shadow-none";

export const secondaryButton =
  "rounded-lg border border-line-strong bg-fill/60 px-4 py-2 text-sm font-semibold hover:bg-fill disabled:opacity-60";

export const card = "frost rounded-2xl p-5 sm:p-6";

export const errorBox = "rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger";
export const noticeBox = "rounded-lg bg-pine-soft px-3 py-2 text-sm text-pine-ink";

/** "Sat 20 December 2026", or "Sat 20 Dec" when `short`. */
export function formatDate(date: string, short = false): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
    timeZone: "UTC",
  });
}

/** "25" becomes "£25"; anything with its own currency or words stays as typed. */
export function formatBudget(budget: string): string {
  const trimmed = budget.trim();
  return /^\d+([.,]\d{1,2})?$/.test(trimmed) ? `£${trimmed}` : trimmed;
}

/** "18:00–21:00", "from 18:00", or "" when no time is set. */
export function formatTimes(start: string, end: string): string {
  if (start && end) return `${start}–${end}`;
  if (start) return `from ${start}`;
  if (end) return `until ${end}`;
  return "";
}

/** "The Castle, 18:00–21:00": where and when, for messages and previews. */
export function formatWhereWhen(day: { gym: string; startTime: string; endTime: string }): string {
  return [day.gym, formatTimes(day.startTime, day.endTime)].filter(Boolean).join(", ");
}

/**
 * Opens the gym in Google Maps (the app on a phone). Searching by name and
 * address shows Google's own place card, with directions and opening hours;
 * a gym with only a pin opens at that pin.
 */
export function googleMapsUrl(place: { gym: string; address: string; lat: number | null; lng: number | null }, city = ""): string {
  const query =
    place.gym && place.address
      ? `${place.gym}, ${place.address}`
      : place.lat !== null && place.lng !== null
        ? `${place.lat},${place.lng}`
        : [place.gym, city].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * Whether two sessions on the same date overlap. A missing start counts as
 * 00:00 and a missing end as 24:00, as in the database check. Back-to-back
 * sessions (one ends at 12:00, the next starts at 12:00) don't clash.
 */
export function sessionsOverlap(
  a: { date: string; startTime: string; endTime: string },
  b: { date: string; startTime: string; endTime: string },
): boolean {
  if (a.date !== b.date) return false;
  const start = (t: string) => t || "00:00";
  const end = (t: string) => t || "24:00";
  return start(a.startTime) < end(b.endTime) && start(b.startTime) < end(a.endTime);
}
