import { sql } from "@/lib/db";

export interface AdminStats {
  totals: Record<string, number>;
  users: { name: string; email: string; instagram: string; joined: string; lastSeen: string | null }[];
  groups: { name: string; inviteCode: string; organizer: string; created: string; sessions: number; people: number; drawn: number }[];
  daily: { day: string; users: number }[];
}

/** Numbers for the owner's dashboard. Only call after isAdmin(). */
export async function fetchAdminStats(): Promise<AdminStats> {
  const db = sql();
  const [t] = await db`
    SELECT
      (SELECT count(*) FROM neon_auth."user")::int AS accounts,
      (SELECT count(*) FROM neon_auth."user" WHERE "createdAt" > now() - interval '7 days')::int AS accounts_7d,
      (SELECT count(*) FROM profiles)::int AS profiles,
      (SELECT count(DISTINCT "userId") FROM neon_auth.session WHERE "updatedAt" > now() - interval '7 days')::int AS active_7d,
      (SELECT count(*) FROM exchanges)::int AS groups,
      (SELECT count(*) FROM santa_days)::int AS sessions,
      (SELECT count(*) FROM participants)::int AS signups,
      (SELECT count(*) FROM santa_days WHERE drawn_at IS NOT NULL)::int AS drawn,
      (SELECT count(*) FROM santa_questions)::int AS questions,
      (SELECT count(*) FROM wishlist_claims)::int AS claims,
      (SELECT count(*) FROM santa_guesses)::int AS guesses,
      (SELECT count(*) FROM session_photos)::int AS photos,
      (SELECT count(*) FROM gift_ideas)::int AS gift_ideas,
      (SELECT count(*) FROM feedback)::int AS feedback`;
  const users = await db`
    SELECT u.name, u.email, coalesce(p.instagram, '') AS instagram, u."createdAt" AS joined,
           (SELECT max(s."updatedAt") FROM neon_auth.session s WHERE s."userId" = u.id) AS last_seen
    FROM neon_auth."user" u LEFT JOIN profiles p ON p.user_id = u.id::text
    ORDER BY u."createdAt" DESC LIMIT 100`;
  const groups = await db`
    SELECT e.name, e.invite_code, e.created_at, coalesce(p.name, '?') AS organizer,
      (SELECT count(*) FROM santa_days d WHERE d.exchange_id = e.id)::int AS sessions,
      (SELECT count(DISTINCT pa.user_id) FROM santa_days d JOIN participants pa ON pa.day_id = d.id WHERE d.exchange_id = e.id)::int AS people,
      (SELECT count(*) FROM santa_days d WHERE d.exchange_id = e.id AND d.drawn_at IS NOT NULL)::int AS drawn
    FROM exchanges e LEFT JOIN profiles p ON p.user_id = e.organizer_id
    ORDER BY e.created_at DESC LIMIT 100`;
  const daily = await db`
    SELECT to_char(d, 'YYYY-MM-DD') AS day,
      (SELECT count(*) FROM neon_auth."user" u WHERE u."createdAt"::date = d)::int AS users
    FROM generate_series(current_date - 13, current_date, interval '1 day') d ORDER BY d`;
  const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
  return {
    totals: t as Record<string, number>,
    users: users.map((u) => ({ name: u.name, email: u.email, instagram: u.instagram, joined: iso(u.joined)!, lastSeen: iso(u.last_seen) })),
    groups: groups.map((g) => ({ name: g.name, inviteCode: g.invite_code, organizer: g.organizer, created: iso(g.created_at)!, sessions: g.sessions, people: g.people, drawn: g.drawn })),
    daily: daily.map((d) => ({ day: d.day, users: d.users })),
  };
}
