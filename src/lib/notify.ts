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

/**
 * "Your Secret Santa match is ready": one email to each person in a day,
 * sent when the organizer draws names. It doesn't say who they drew, so a
 * glance at a phone's lock screen can't spoil it; the link opens the app,
 * where they unwrap their match.
 *
 * Sent from MAIL_FROM through Resend. Until a domain is verified in Resend,
 * it only delivers to the Resend account's own address, and the rest fail
 * quietly: the draw itself always goes ahead.
 */
export async function emailMatchesReady(input: {
  exchangeName: string;
  dateLabel: string;
  budget: string;
  link: string;
  people: { name: string; email: string }[];
}): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key || input.people.length === 0) return false;
  const from = process.env.MAIL_FROM || "Climbing Secret Santa <onboarding@resend.dev>";

  const emails = input.people.map((person) => ({
    from,
    to: [person.email],
    subject: `🎁 Your Secret Santa match is ready: ${input.exchangeName}, ${input.dateLabel}`,
    text: [
      `Hi ${person.name.split(" ")[0] || "there"},`,
      "",
      `Names have been drawn for ${input.exchangeName} on ${input.dateLabel}. Your match is waiting for you to unwrap it:`,
      "",
      input.link,
      "",
      `${input.budget ? `Budget: ${input.budget}. ` : ""}Their wishlist and gift ideas are on the same page. Keep it secret! 🤫`,
      "",
      "Baaa,",
      "Gruff, the Christmas goat 🐐",
    ]
      .filter((line, i, all) => !(line === "" && all[i - 1] === ""))
      .join("\n"),
  }));

  try {
    // Resend's batch endpoint sends up to 100 emails in one request.
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(emails.slice(0, 100)),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.warn("Match emails failed:", response.status, await response.text());
    return response.ok;
  } catch (error) {
    console.warn("Match emails failed:", error);
    return false;
  }
}

/**
 * The day-before reminder for one person in a session: where and when, a
 * nudge about their present (without naming who it's for, in case someone
 * glances at their phone), and questions waiting for them.
 */
export async function emailReminders(
  emails: { to: string; subject: string; text: string }[],
): Promise<number> {
  const key = process.env.RESEND_API_KEY;
  if (!key || emails.length === 0) return 0;
  const from = process.env.MAIL_FROM || "Climbing Secret Santa <onboarding@resend.dev>";
  let sent = 0;
  for (let i = 0; i < emails.length; i += 100) {
    const batch = emails.slice(i, i + 100).map((email) => ({ from, to: [email.to], subject: email.subject, text: email.text }));
    try {
      const response = await fetch("https://api.resend.com/emails/batch", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) sent += batch.length;
      else console.warn("Reminder emails failed:", response.status, await response.text());
    } catch (error) {
      console.warn("Reminder emails failed:", error);
    }
  }
  return sent;
}
