import { formatDate, formatWhereWhen } from "@/components/ui";
import { takeTomorrowsSessions } from "@/lib/after-draw";
import { emailReminders } from "@/lib/notify";
import { MIN_PARTICIPANTS } from "@/lib/rules";

/**
 * Sends the "tomorrow" reminders (and "today" for sessions added too late
 * for yesterday's run). Called once a day by the Cloudflare cron
 * trigger (see custom-worker.ts) with the CRON_SECRET; each session is only
 * reminded once.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Not found", { status: 404 });
  }
  const site = process.env.SITE_URL || "https://climbing-secret-santa.ddatadriven.workers.dev";
  const sessions = await takeTomorrowsSessions();
  const emails: { to: string; subject: string; text: string }[] = [];

  for (const s of sessions) {
    const when = [formatDate(s.date), formatWhereWhen(s)].filter(Boolean).join(", ");
    const link = `${site}/s/${s.inviteCode}`;
    const maps = s.gym ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([s.gym, s.address].filter(Boolean).join(", "))}` : "";

    for (const person of s.people) {
      const first = person.name.split(" ")[0] || "there";
      const lines = [`Hi ${first},`, "", `${s.today ? "Today" : "Tomorrow"} is Secret Santa climbing with ${s.exchangeName}: ${when}.`];
      if (maps) lines.push(`Map: ${maps}`);
      lines.push("");
      if (s.drawn && person.recipientName) {
        lines.push(
          person.giftStatus === "given"
            ? "Your present is already handed over. Legend! 🎁"
            : person.giftStatus === "bought"
              ? "Your present is bought. Don't forget to bring it! 🎁"
              : "Your present isn't marked as bought yet. There's still time! Gift ideas are in the app. 🎁",
        );
      } else if (!s.drawn) {
        lines.push("Names haven't been drawn yet. Keep an eye on the app.");
      }
      if (person.openQuestions > 0) {
        lines.push(`Your Secret Santa asked you ${person.openQuestions === 1 ? "a question" : `${person.openQuestions} questions`}. Answer in the app so they get it right!`);
      }
      lines.push("", link, "", "Baaa,", "Gruff, the Christmas goat 🐐");
      emails.push({ to: person.email, subject: `🎄 ${s.today ? "Today" : "Tomorrow"}: Secret Santa with ${s.exchangeName}`, text: lines.join("\n") });
    }

    // The organizer hears about a session that still needs a draw.
    if (!s.drawn && s.organizerEmail) {
      const ready = s.people.length >= MIN_PARTICIPANTS;
      emails.push({
        to: s.organizerEmail,
        subject: `🎲 ${s.today ? "Today's" : "Tomorrow's"} Secret Santa isn't drawn yet: ${s.exchangeName}`,
        text: [
          `${s.exchangeName}, ${when}: ${s.people.length} people are in.`,
          ready ? "Draw names now so everyone has time to get a present:" : `It needs ${MIN_PARTICIPANTS - s.people.length} more to draw names:`,
          "",
          link,
        ].join("\n"),
      });
    }
  }

  const sent = await emailReminders(emails);
  return Response.json({ sessions: sessions.length, emails: emails.length, sent });
}
