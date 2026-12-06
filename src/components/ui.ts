/** Shared class names, so forms and buttons look the same everywhere. */

export const inputClass =
  "mt-1.5 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

export const primaryButton =
  "rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60";

export const secondaryButton =
  "rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-semibold hover:bg-fill disabled:opacity-60";

export const card = "rounded-xl border border-line bg-surface p-5 shadow-sm";

export const errorBox = "rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger";
export const noticeBox = "rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-ink";

export function formatDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
