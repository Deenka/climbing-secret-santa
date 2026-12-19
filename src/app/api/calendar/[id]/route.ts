import { formatBudget } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { fetchCalendarSession } from "@/lib/after-draw";
import { sessionIcs } from "@/lib/ics";

/** A session as an .ics file, so iPhone, Mac and Outlook can add it to their calendar. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const session = await fetchCalendarSession(id, user.id);
  if (!session) return new Response("Not found", { status: 404 });
  const ics = sessionIcs({
    id,
    date: session.date,
    startTime: session.startTime,
    endTime: session.endTime,
    title: `🎁 Secret Santa: ${session.groupName}`,
    place: [session.gym, session.address].filter(Boolean).join(", "),
    details: `Climbing Secret Santa${session.budget ? `, budget ${formatBudget(session.budget)}` : ""}. Don't forget the present!`,
  });
  return new Response(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="secret-santa.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
