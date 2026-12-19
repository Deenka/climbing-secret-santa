"use server";

import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { isAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth/server";
import { deleteFeedback, FEEDBACK_KINDS, insertFeedback, recentFeedbackCount, type FeedbackKind } from "@/lib/db";
import { emailFeedback } from "@/lib/notify";
import { safeNext } from "@/lib/paths";

export type FeedbackResult = { ok: true } | { error: string } | null;

const MAX_LENGTH = 2000;

/** Saves a bug report, idea, message or agent request sent through the goat. */
export async function sendFeedbackAction(_prev: FeedbackResult, formData: FormData): Promise<FeedbackResult> {
  // Bots fill in every field, including this hidden one.
  if (String(formData.get("website") ?? "")) return { ok: true };

  const kind = String(formData.get("kind") ?? "") as FeedbackKind;
  if (!FEEDBACK_KINDS.includes(kind)) return { error: "Pick what kind of message this is." };

  let message = String(formData.get("message") ?? "").trim();
  const agent = String(formData.get("agent") ?? "").trim().slice(0, 60);
  if (kind === "agent" && agent) message = `Agent: ${agent}\n${message}`;
  if (message.length < 3) return { error: "Write a few words first." };
  if (message.length > MAX_LENGTH) return { error: `Please keep it under ${MAX_LENGTH} characters.` };

  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const contact = String(formData.get("email") ?? "").trim().slice(0, 200);
  if (!name) return { error: "Add your name, so Data Driven knows who wrote." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return { error: "Add an email Data Driven can reply to." };
  const page = safeNext(String(formData.get("page") ?? "/")).slice(0, 300);
  const user = await getUser();

  // A light brake on floods: 10 messages per signed-in person per hour,
  // 30 per hour from everyone signed out together.
  const recent = await recentFeedbackCount(user?.id ?? null, 60);
  if (recent >= (user ? 10 : 30)) return { error: "The goat's inbox is full for now. Try again in an hour." };

  const entry = { kind, message, contact, page, userName: name, userEmail: user?.email ?? "" };
  await insertFeedback({ ...entry, userId: user?.id ?? null });
  // A copy by email, if that's set up. The inbox has it either way.
  await emailFeedback(entry);
  return { ok: true };
}

export async function deleteFeedbackAction(id: string): Promise<void> {
  if (!isAdmin(await getUser())) notFound();
  await deleteFeedback(id);
  refresh();
}
