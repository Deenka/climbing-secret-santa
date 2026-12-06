"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/server";
import {
  deleteExchange,
  deleteParticipant,
  fetchExchangeByCode,
  fetchParticipants,
  insertExchange,
  resetDraw,
  saveDraw,
  upsertParticipant,
} from "@/lib/db";
import { drawPairs, MIN_PARTICIPANTS, newInviteCode, normalizeInstagram } from "@/lib/draw";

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

const SIGN_IN_FIRST = { error: "Sign in first." };
const NOT_FOUND = { error: "That Secret Santa doesn't exist any more." };

const field = (formData: FormData, name: string, max: number) =>
  String(formData.get(name) ?? "").trim().slice(0, max);

/** Creates a Secret Santa organized by the signed-in user and opens it. */
export async function createExchangeAction(_previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST.error);

  const name = field(formData, "name", 80);
  if (!name) return fail("Give it a name, e.g. “Crag crew 2026”.");
  const budget = field(formData, "budget", 40);
  const date = field(formData, "date", 10);
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("That date isn't valid.");

  const inviteCode = newInviteCode();
  await insertExchange({ inviteCode, name, budget, date: date || null, organizerId: user.id });
  redirect(`/s/${inviteCode}`);
}

/**
 * Opts the signed-in user in (or updates their entry). The person comes from
 * the login, never from the form, so nobody can sign someone else up.
 */
export async function joinAction(_previous: FormResult, formData: FormData): Promise<FormResult> {
  const user = await getUser();
  const fail = (error: string): FormResult => ({ error, values: typed(formData) });
  if (!user) return fail(SIGN_IN_FIRST.error);
  const exchange = await fetchExchangeByCode(field(formData, "code", 20));
  if (!exchange) return fail(NOT_FOUND.error);

  if (formData.get("consent") !== "on") return fail("Tick the box to confirm you want to take part.");
  const instagram = normalizeInstagram(field(formData, "instagram", 100));
  if (!instagram) return fail("Enter your Instagram handle, e.g. @boulder.bea.");
  const displayName = field(formData, "name", 60) || user.name;

  const result = await upsertParticipant(exchange.id, {
    userId: user.id,
    name: displayName,
    instagram,
    wishlist: field(formData, "wishlist", 1000),
  });
  if (result === "handle-taken") return fail(`@${instagram} has already joined this Secret Santa.`);
  if (result === "closed") return fail("Names have already been drawn, so nobody new can join.");

  refresh();
  return { notice: "Saved." };
}

export async function leaveAction(code: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGN_IN_FIRST;
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;

  if (!(await deleteParticipant(exchange.id, user.id))) {
    return { error: "Names have already been drawn, so you can't leave now. Ask the organizer to reset the draw." };
  }
  refresh();
  return null;
}

/** Draws names. Only the organizer can, and only once. */
export async function drawAction(code: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGN_IN_FIRST;
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (exchange.organizerId !== user.id) return { error: "Only the organizer can draw names." };
  if (exchange.drawn) return { error: "Names have already been drawn." };

  const participants = await fetchParticipants(exchange.id);
  if (participants.length < MIN_PARTICIPANTS) {
    return { error: `You need at least ${MIN_PARTICIPANTS} people in to draw names.` };
  }

  const saved = await saveDraw(exchange.id, user.id, drawPairs(participants.map((p) => p.userId)));
  refresh();
  return saved ? null : { error: "Someone joined or left just now. Check the list and draw again." };
}

export async function resetDrawAction(code: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGN_IN_FIRST;
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (!(await resetDraw(exchange.id, user.id))) return { error: "Only the organizer can reset the draw." };
  refresh();
  return null;
}

export async function deleteExchangeAction(code: string): Promise<FormState> {
  const user = await getUser();
  if (!user) return SIGN_IN_FIRST;
  const exchange = typeof code === "string" ? await fetchExchangeByCode(code) : undefined;
  if (!exchange) return NOT_FOUND;
  if (!(await deleteExchange(exchange.id, user.id))) return { error: "Only the organizer can delete it." };
  redirect("/");
}
