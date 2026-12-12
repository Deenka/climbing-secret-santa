import type { FeedbackKind } from "@/lib/db";

/**
 * Emails a copy of each goat message to FEEDBACK_EMAIL through Resend
 * (resend.com). Needs RESEND_API_KEY; without it, or if sending fails, the
 * message is still in the /feedback inbox.
 *
 * Without a verified domain, Resend only delivers to the email address the
 * Resend account was created with, so create it with FEEDBACK_EMAIL.
 */

const LABELS: Record<FeedbackKind, string> = {
  bug: "🐞 Bug report",
  idea: "💡 Idea",
  message: "💬 Message",
  agent: "🤖 Connect-an-agent request",
};

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function emailFeedback(input: {
  kind: FeedbackKind;
  message: string;
  contact: string;
  page: string;
  userName: string;
  userEmail: string;
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.FEEDBACK_EMAIL;
  if (!key || !to) return false;

  const from = input.userName ? `${input.userName}${input.userEmail ? ` <${input.userEmail}>` : ""}` : "someone signed out";
  const replyTo = looksLikeEmail(input.contact) ? input.contact : input.userEmail || undefined;
  const text = [
    input.message,
    "",
    "—",
    `From: ${from}`,
    input.contact && `Reply to: ${input.contact}`,
    `Page: ${input.page}`,
  ]
    .filter((line) => line !== "")
    .join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.FEEDBACK_FROM || "Climbing Secret Santa goat <onboarding@resend.dev>",
        to: [to],
        reply_to: replyTo,
        subject: `[Goat] ${LABELS[input.kind]} from ${input.userName || "someone signed out"}`,
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.warn("Feedback email failed:", response.status, await response.text());
    return response.ok;
  } catch (error) {
    console.warn("Feedback email failed:", error);
    return false;
  }
}
