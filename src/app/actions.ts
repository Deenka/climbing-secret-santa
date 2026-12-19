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

/** The gym picked on the map: its name, address and pin (when valid). */
function placeFrom(formData: FormData) {
  const lat = Number(field(formData, "lat", 20));
  const lng = Number(field(formData, "lng", 20));
  const hasPin =
    field(formData, "lat", 20) !== "" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  return {
    gym: field(formData, "gym", 80),
    address: field(formData, "address", 160),
    lat: hasPin ? lat : null,
    lng: hasPin ? lng : null,
  };
}

const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);

/** The group's usual gym, as the exchange stores it. */
function groupGym(formData: FormData) {
  const place = placeFrom(formData);
  return { gym: place.gym, gymAddress: place.address, gymLat: place.lat, gymLng: place.lng };
}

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
    ...groupGym(formData),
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
    about: field(formData, "about", 1000),
  });
  if (!saved) return fail(`@${instagram} is already linked to another account.`);

  // Someone finishing their profile goes on to wherever they were heading.
  if (isNew) redirect(safeNext(formData.get("next")));
  refresh();
  return { notice: "Saved." };
}

/** Adds a climbing session on a date. Organizer only. Returns the new session's id. */
export async function addDayAction(code: string, date: string): Promise<{ error: string } | { dayId: string }> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (exchange.organizerId !== user.id) return { error: "Only the organizer can choose the days." };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "That date isn't valid." };

  const dayId = await insertDay(exchange.id, user.id, date);
  if (!dayId) return { error: "That day couldn't be added. It may be in the past." };
  refresh();
  return { dayId };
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

  const { result, clashWith } = await joinDay(dayId, user.id);
  if (result === "notime") return { error: "The organizer hasn't set the time for this session yet." };
  if (result === "clash") {
    return { error: `You're already in ${clashWith} at the same time. Leave that one first to join this one.` };
  }
  if (result === "drawn") return { error: "Names have already been drawn for this session." };
  refresh();
  return null;
}

/**
 * "Switch to this session": leaves the clashing sessions the user is in and
 * joins this one. `target` is "from1+from2,toDayId". If the join still
 * fails, the user is put back where they were.
 */
export async function switchDayAction(target: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: SIGN_IN_FIRST };
  const [fromPart, toId] = String(target ?? "").split(",");
  const fromIds = (fromPart ?? "").split("+");
  if (!isUuid(toId) || fromIds.length === 0 || !fromIds.every(isUuid)) return DAY_NOT_FOUND;
  const left: string[] = [];
  for (const fromId of fromIds) {
    if (await leaveDay(fromId, user.id)) left.push(fromId);
    else {
      for (const back of left) await joinDay(back, user.id);
      return { error: "Names are already drawn for one of your other sessions, so you can't leave it." };
    }
  }
  const { result, clashWith } = await joinDay(toId, user.id);
  if (result !== "joined" && result !== "already") {
    for (const back of left) await joinDay(back, user.id);
    refresh();
    if (result === "clash") return { error: `You're also in ${clashWith} at the same time. Leave that one too.` };
    if (result === "notime") return { error: "The organizer hasn't set the time for this session yet." };
    return { error: "Names have already been drawn for this session." };
  }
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
    ...groupGym(formData),
  });
  if (!saved) return fail("Only the organizer can change these.");
  refresh();
  return { notice: "Saved." };
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Sets where and when the crew climbs in a session. Organizer only. */
export async function updateDayAction(dayId: string, _previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST);
  if (!isUuid(dayId)) return fail(DAY_NOT_FOUND.error);
  const { gym, address, lat, lng } = placeFrom(formData);
  const startTime = field(formData, "startTime", 5);
  const endTime = field(formData, "endTime", 5);
  if (!gym) return fail("Pick a gym, or add your own.");
  if (!startTime || !endTime) return fail("Set both times, so nobody ends up in two sessions at once.");
  if (!TIME.test(startTime) || !TIME.test(endTime)) return fail("Use times like 18:30.");
  if (endTime <= startTime) return fail("The end time should be after the start time.");

  const { saved, clashing } = await updateDayDetails(dayId, user.id, {
    gym,
    address,
    lat,
    lng,
    startTime,
    endTime,
  });
  if (clashing) {
    return fail(`${clashing.join(", ")} would be in two sessions at once with that time. Pick another time, or ask them to leave one.`);
  }
  if (!saved) return fail("Only the organizer can change where and when.");
  // "I'm climbing in this session too": the organizer is counted like
  // everyone else. If they're in a clashing session, the day panel shows it
  // with a Switch button, so the save itself still succeeds.
  if (formData.get("imIn") === "on") await joinDay(dayId, user.id);
  refresh();
  return { notice: "Saved." };
}

/** A gym found on the map search. */
export interface GymResult {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

/**
 * Looks gyms up on OpenStreetMap (Nominatim), near the group's city.
 * Run on the server so the request carries the app's name, as Nominatim's
 * usage policy asks; only the search words are sent.
 */
export async function searchGymsAction(query: string, city: string): Promise<{ error: string } | { results: GymResult[] }> {
  if (!(await getUser())) return { error: SIGN_IN_FIRST };
  const q = String(query ?? "").trim().slice(0, 100);
  if (q.length < 2) return { error: "Type at least two letters." };
  const place = String(city ?? "").trim().slice(0, 60);

  async function search(text: string): Promise<GymResult[]> {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.search = new URLSearchParams({ q: text, format: "jsonv2", limit: "8", addressdetails: "1", "accept-language": "en" }).toString();
    const response = await fetch(url, {
      headers: { "User-Agent": "climbing-secret-santa/1.0 (gym search)" },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`Map search failed: ${response.status}`);
    const rows = (await response.json()) as {
      name?: string;
      display_name: string;
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }[];
    return rows.map((row) => {
      const a = row.address ?? {};
      const street = [a.house_number, a.road].filter(Boolean).join(" ");
      const area = a.suburb ?? a.neighbourhood ?? a.city_district ?? "";
      const town = (a.city ?? a.town ?? a.village ?? "").replace(/^Greater London$/, "London");
      const address = [street, area, town, a.postcode].filter(Boolean).join(", ");
      return {
        name: row.name || row.display_name.split(",")[0],
        address: address || row.display_name.split(",").slice(1, 4).join(",").trim(),
        lat: Number(row.lat),
        lng: Number(row.lon),
      };
    });
  }

  try {
    const near = place && !q.toLowerCase().includes(place.toLowerCase()) ? await search(`${q}, ${place}`) : [];
    const results = near.length > 0 ? near : await search(q);
    return { results: results.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)) };
  } catch (error) {
    console.warn("Gym search failed:", error);
    return { error: "The map search isn't answering. Try again, or add the gym yourself." };
  }
}
