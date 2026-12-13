"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/server";
import {
  deleteDay,
  deleteExchange,
  fetchDayOwner,
  fetchDayParticipantIds,
  fetchDrawEmailContext,
  fetchExchangeByCode,
  fetchProfile,
  insertDay,
  insertExchange,
  joinDay,
  leaveDay,
  resetDraw,
  chooseGiftIdea,
  fetchGiftContext,
  saveDraw,
  saveProfile,
  updateDayDetails,
  updateExchangeDetails,
} from "@/lib/db";
import { CLIMBING_STYLES, LEVELS, type ClimbingStyle, type Level } from "@/lib/gifts/catalog";
import { suggestGifts } from "@/lib/gifts/suggest";
import { drawPairs, MIN_PARTICIPANTS, newInviteCode, normalizeInstagram } from "@/lib/draw";
import { safeNext } from "@/lib/paths";
import { emailMatchesReady } from "@/lib/notify";
import { formatBudget, formatDate, formatWhereWhen } from "@/components/ui";

export type FormState = { error: string } | { notice: string } | null;

/**
 * An error plus what was typed. React clears a form after its action runs,
 * so forms put these values back instead of making people retype them.
 */
export type FormResult = { error: string; values: Record<string, string> } | { notice: string } | null;

function typed(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string" && !key.startsWith("$")) values[key] = value;
  });
  return values;
}

const SIGN_IN_FIRST = "Sign in first.";
const NOT_FOUND = { error: "That Secret Santa doesn't exist any more." };
const DAY_NOT_FOUND = { error: "That day isn't part of this Secret Santa any more." };

const field = (formData: FormData, name: string, max: number) =>
  String(formData.get(name) ?? "").trim().slice(0, max);

const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);

/** Creates a Secret Santa organized by the signed-in user and opens it. */
export async function createExchangeAction(_previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST);

  const name = field(formData, "name", 80);
  if (!name) return fail("Give it a name, e.g. “Crag crew 2026”.");

  const inviteCode = newInviteCode();
  await insertExchange({
    inviteCode,
    name,
    budget: field(formData, "budget", 40),
    city: field(formData, "city", 60),
    gym: field(formData, "gym", 80),
    organizerId: user.id,
  });
  redirect(`/s/${inviteCode}`);
}

/** Saves the signed-in user's name, Instagram handle and wishlist. */
export async function saveProfileAction(_previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  // Checkboxes send several "styles" values; keep them all so the form can tick them again.
  const fail = (error: string): FormResult => ({
    error,
    values: { ...typed(formData), styles: formData.getAll("styles").join(",") },
  });
  if (!user) return fail(SIGN_IN_FIRST);

  const name = field(formData, "name", 60);
  if (!name) return fail("Enter your name.");
  const instagram = normalizeInstagram(field(formData, "instagram", 100));
  if (!instagram) return fail("Enter your Instagram handle, e.g. @boulder.bea.");

  const isNew = !(await fetchProfile(user.id));
  const styleIds = new Set<string>(CLIMBING_STYLES.map((style) => style.id));
  const styles = formData.getAll("styles").filter((s): s is ClimbingStyle => typeof s === "string" && styleIds.has(s));
  const levelValue = field(formData, "level", 20);
  const level = (LEVELS.some((option) => option.id === levelValue) ? levelValue : "") as Level | "";

  const saved = await saveProfile({
    userId: user.id,
    name,
    instagram,
    wishlist: field(formData, "wishlist", 1000),
    styles,
    level,
    hasAlready: field(formData, "hasAlready", 500),
  });
  if (!saved) return fail(`@${instagram} is already linked to another account.`);

  // Someone finishing their profile goes on to wherever they were heading.
  if (isNew) redirect(safeNext(formData.get("next")));
  refresh();
  return { notice: "Saved." };
}

/** Adds a climbing day to the Secret Santa. Organizer only. */
export async function addDayAction(code: string, date: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (exchange.organizerId !== user.id) return { error: "Only the organizer can choose the days." };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "That date isn't valid." };

  if (!(await insertDay(exchange.id, user.id, date))) {
    return { error: "That day couldn't be added. It may be in the past or already chosen." };
  }
  refresh();
  return null;
}

export async function removeDayAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  if (!isUuid(dayId) || !(await deleteDay(dayId, user.id))) return { error: "Only the organizer can remove a day." };
  refresh();
  return null;
}

/**
 * Opts the signed-in user in for one day. The person comes from the login,
 * never from the browser, so nobody can sign someone else up.
 */
export async function joinDayAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  if (!(await fetchProfile(user.id))) return { error: "Add your Instagram handle to your profile first." };
  if (!isUuid(dayId) || !(await fetchDayOwner(dayId))) return DAY_NOT_FOUND;

  if (!(await joinDay(dayId, user.id))) return { error: "Names have already been drawn for this day." };
  refresh();
  return null;
}

export async function leaveDayAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  if (!isUuid(dayId) || !(await leaveDay(dayId, user.id))) {
    return { error: "Names have already been drawn, so you can't leave now. Ask the organizer to reset the draw." };
  }
  refresh();
  return null;
}

/** Draws names for one day. Only the organizer can, and only once. */
export async function drawDayAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const owner = isUuid(dayId) ? await fetchDayOwner(dayId) : undefined;
  if (!owner) return DAY_NOT_FOUND;
  if (owner.organizerId !== user.id) return { error: "Only the organizer can draw names." };
  if (owner.drawn) return { error: "Names have already been drawn for this day." };

  const ids = await fetchDayParticipantIds(dayId);
  if (ids.length < MIN_PARTICIPANTS) {
    return { error: `This day needs at least ${MIN_PARTICIPANTS} people to draw names.` };
  }

  const saved = await saveDraw(dayId, user.id, drawPairs(ids));
  if (saved) await sendMatchEmails(dayId);
  refresh();
  return saved ? null : { error: "Someone joined or left just now. Check the list and draw again." };
}

/** Tells everyone in the day that their match is ready. Never blocks the draw. */
async function sendMatchEmails(dayId: string) {
  try {
    const context = await fetchDrawEmailContext(dayId);
    if (!context) return;
    const head = await headers();
    const host = head.get("x-forwarded-host") ?? head.get("host");
    if (!host) return;
    const protocol = head.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
    await emailMatchesReady({
      exchangeName: context.exchangeName,
      dateLabel: [formatDate(context.date), formatWhereWhen(context)].filter(Boolean).join(", "),
      budget: context.budget ? formatBudget(context.budget) : "",
      link: `${protocol}://${host}/s/${context.inviteCode}`,
      people: context.people,
    });
  } catch (error) {
    console.warn("Match emails failed:", error);
  }
}

export async function resetDayAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  if (!isUuid(dayId) || !(await resetDraw(dayId, user.id))) return { error: "Only the organizer can reset the draw." };
  refresh();
  return null;
}

export async function deleteExchangeAction(code: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (!(await deleteExchange(exchange.id, user.id))) return { error: "Only the organizer can delete it." };
  redirect("/my");
}

/* ---------- Gift ideas ---------- */

/**
 * Suggests a new round of gift ideas for the signed-in Santa's match on a
 * day. Uses Workers AI when it's available and the catalog otherwise; ideas
 * already given to another Santa that day are never repeated.
 */
export async function suggestGiftsAction(dayId: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const context = isUuid(dayId) ? await fetchGiftContext(dayId, user.id) : undefined;
  if (!context) return { error: "Gift ideas appear once names are drawn for this day." };

  const outcome = await suggestGifts(dayId, user.id, context);
  if (outcome.error) return { error: outcome.error };
  refresh();
  return null;
}

/** Marks the idea the Santa will buy, or clears it when `key` is null. */
export async function chooseGiftAction(dayId: string, key: string | null): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  if (!isUuid(dayId) || (key !== null && typeof key !== "string")) return DAY_NOT_FOUND;
  if (!(await chooseGiftIdea(dayId, user.id, key))) return { error: "That idea isn't on your list." };
  refresh();
  return null;
}

/** Renames the group and sets its budget, city and usual gym. Organizer only. */
export async function updateExchangeAction(code: string, _previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST);
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return fail(NOT_FOUND.error);
  const name = field(formData, "name", 80);
  if (!name) return fail("Give it a name, e.g. “Crag crew Christmas”.");
  const saved = await updateExchangeDetails(exchange.id, user.id, {
    name,
    budget: field(formData, "budget", 40),
    city: field(formData, "city", 60),
    gym: field(formData, "gym", 80),
  });
  if (!saved) return fail("Only the organizer can change these.");
  refresh();
  return { notice: "Saved." };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Sets where and when the crew climbs on a day. Organizer only. */
export async function updateDayAction(dayId: string, _previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST);
  if (!isUuid(dayId)) return fail(DAY_NOT_FOUND.error);
  const gym = field(formData, "gym", 80);
  const startTime = field(formData, "startTime", 5);
  const endTime = field(formData, "endTime", 5);
  if ((startTime && !TIME.test(startTime)) || (endTime && !TIME.test(endTime))) return fail("Use times like 18:30.");
  if (startTime && endTime && endTime <= startTime) return fail("The end time should be after the start time.");
  if (!(await updateDayDetails(dayId, user.id, { gym, startTime, endTime }))) {
    return fail("Only the organizer can change where and when.");
  }
  refresh();
  return { notice: "Saved." };
}
