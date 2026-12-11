import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Pair } from "@/lib/draw";

/** SQL for the Neon Postgres database. Server-side only. */

let client: NeonQueryFunction<false, false> | undefined;

function sql(): NeonQueryFunction<false, false> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
    client = neon(url);
  }
  return client;
}

type Row = Record<string, unknown>;

const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === "23505";

/* ---------- Profiles ---------- */

export interface Profile {
  userId: string;
  name: string;
  instagram: string;
  wishlist: string;
}

function toProfile(row: Row): Profile {
  return {
    userId: row.user_id as string,
    name: row.name as string,
    instagram: row.instagram as string,
    wishlist: row.wishlist as string,
  };
}

export async function fetchProfile(userId: string): Promise<Profile | undefined> {
  const rows = await sql()`SELECT user_id, name, instagram, wishlist FROM profiles WHERE user_id = ${userId}`;
  return rows[0] ? toProfile(rows[0]) : undefined;
}

/** True if someone other than `exceptUserId` already uses this handle. */
export async function instagramTaken(instagram: string, exceptUserId = ""): Promise<boolean> {
  const rows = await sql()`SELECT 1 FROM profiles WHERE instagram = ${instagram} AND user_id <> ${exceptUserId}`;
  return rows.length > 0;
}

/** Creates or updates a profile. Returns false if the handle belongs to someone else. */
export async function saveProfile(profile: Profile): Promise<boolean> {
  try {
    await sql()`
      INSERT INTO profiles (user_id, name, instagram, wishlist)
      VALUES (${profile.userId}, ${profile.name}, ${profile.instagram}, ${profile.wishlist})
      ON CONFLICT (user_id)
        DO UPDATE SET name = EXCLUDED.name, instagram = EXCLUDED.instagram, wishlist = EXCLUDED.wishlist`;
    return true;
  } catch (error) {
    if (isUniqueViolation(error)) return false;
    throw error;
  }
}

/* ---------- Exchanges ---------- */

export interface Exchange {
  id: string;
  inviteCode: string;
  name: string;
  budget: string;
  organizerId: string;
}

/** An exchange in someone's list on the home page. */
export interface ExchangeSummary extends Exchange {
  dayCount: number;
  nextDay: string | null;
  myDays: number;
}

function toExchange(row: Row): Exchange {
  return {
    id: row.id as string,
    inviteCode: row.invite_code as string,
    name: row.name as string,
    budget: row.budget as string,
    organizerId: row.organizer_id as string,
  };
}

export async function insertExchange(input: Omit<Exchange, "id">): Promise<void> {
  await sql()`
    INSERT INTO exchanges (invite_code, name, budget, organizer_id)
    VALUES (${input.inviteCode}, ${input.name}, ${input.budget}, ${input.organizerId})`;
}

export async function fetchExchangeByCode(code: string): Promise<Exchange | undefined> {
  const rows = await sql()`SELECT id, invite_code, name, budget, organizer_id FROM exchanges WHERE invite_code = ${code}`;
  return rows[0] ? toExchange(rows[0]) : undefined;
}

/** Exchanges the user organizes or has joined a day of, newest first. */
export async function fetchUserExchanges(userId: string): Promise<ExchangeSummary[]> {
  const rows = await sql()`
    SELECT e.id, e.invite_code, e.name, e.budget, e.organizer_id,
      (SELECT count(*)::int FROM santa_days d WHERE d.exchange_id = e.id) AS day_count,
      (SELECT to_char(min(d.day), 'YYYY-MM-DD') FROM santa_days d
        WHERE d.exchange_id = e.id AND d.day >= current_date) AS next_day,
      (SELECT count(*)::int FROM santa_days d JOIN participants p ON p.day_id = d.id
        WHERE d.exchange_id = e.id AND p.user_id = ${userId}) AS my_days
    FROM exchanges e
    WHERE e.organizer_id = ${userId}
       OR EXISTS (SELECT 1 FROM santa_days d JOIN participants p ON p.day_id = d.id
                  WHERE d.exchange_id = e.id AND p.user_id = ${userId})
    ORDER BY e.created_at DESC`;
  return rows.map((row) => ({
    ...toExchange(row),
    dayCount: row.day_count as number,
    nextDay: (row.next_day as string | null) ?? null,
    myDays: row.my_days as number,
  }));
}

/** Deletes an exchange and everything in it. Organizer only. */
export async function deleteExchange(exchangeId: string, organizerId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM exchanges WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId} RETURNING id`;
  return rows.length > 0;
}

/* ---------- Santa days ---------- */

export interface SantaDay {
  id: string;
  date: string;
  drawn: boolean;
  participants: Pick<Profile, "userId" | "name" | "instagram">[];
}

export async function fetchDays(exchangeId: string): Promise<SantaDay[]> {
  const [days, people] = await Promise.all([
    sql()`
      SELECT id, to_char(day, 'YYYY-MM-DD') AS day, drawn_at IS NOT NULL AS drawn
      FROM santa_days WHERE exchange_id = ${exchangeId}::uuid ORDER BY day`,
    sql()`
      SELECT p.day_id, pr.user_id, pr.name, pr.instagram
      FROM participants p
      JOIN santa_days d ON d.id = p.day_id
      JOIN profiles pr ON pr.user_id = p.user_id
      WHERE d.exchange_id = ${exchangeId}::uuid
      ORDER BY p.joined_at`,
  ]);
  return days.map((day) => ({
    id: day.id as string,
    date: day.day as string,
    drawn: day.drawn as boolean,
    participants: people
      .filter((person) => person.day_id === day.id)
      .map((person) => ({
        userId: person.user_id as string,
        name: person.name as string,
        instagram: person.instagram as string,
      })),
  }));
}

/** Adds a Secret Santa day. Organizer only, and not in the past. Returns whether it was added. */
export async function insertDay(exchangeId: string, organizerId: string, date: string): Promise<boolean> {
  const rows = await sql()`
    INSERT INTO santa_days (exchange_id, day)
    SELECT id, ${date}::date FROM exchanges
    WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId}
      AND ${date}::date >= current_date - 1
    ON CONFLICT (exchange_id, day) DO NOTHING
    RETURNING id`;
  return rows.length > 0;
}

/** Removes a day and everyone's entry for it. Organizer only. */
export async function deleteDay(dayId: string, organizerId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM santa_days d USING exchanges e
    WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
    RETURNING d.id`;
  return rows.length > 0;
}

/** Opts the user in for a day, as long as names haven't been drawn for it yet. */
export async function joinDay(dayId: string, userId: string): Promise<boolean> {
  const rows = await sql()`
    INSERT INTO participants (day_id, user_id)
    SELECT id, ${userId} FROM santa_days WHERE id = ${dayId}::uuid AND drawn_at IS NULL
    ON CONFLICT DO NOTHING
    RETURNING user_id`;
  return rows.length > 0;
}

/** Takes the user out of a day, but only before names are drawn. */
export async function leaveDay(dayId: string, userId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM participants p USING santa_days d
    WHERE p.day_id = ${dayId}::uuid AND p.user_id = ${userId} AND d.id = p.day_id AND d.drawn_at IS NULL
    RETURNING p.user_id`;
  return rows.length > 0;
}

/** The organizer of the exchange a day belongs to, and whether the day is drawn. */
export async function fetchDayOwner(dayId: string): Promise<{ organizerId: string; drawn: boolean } | undefined> {
  const rows = await sql()`
    SELECT e.organizer_id, d.drawn_at IS NOT NULL AS drawn
    FROM santa_days d JOIN exchanges e ON e.id = d.exchange_id
    WHERE d.id = ${dayId}::uuid`;
  return rows[0] ? { organizerId: rows[0].organizer_id as string, drawn: rows[0].drawn as boolean } : undefined;
}

export async function fetchDayParticipantIds(dayId: string): Promise<string[]> {
  const rows = await sql()`SELECT user_id FROM participants WHERE day_id = ${dayId}::uuid`;
  return rows.map((row) => row.user_id as string);
}

/** The person this giver buys for on a day. Only ever looked up for the signed-in giver. */
export async function fetchRecipient(dayId: string, giverId: string): Promise<Profile | undefined> {
  const rows = await sql()`
    SELECT pr.user_id, pr.name, pr.instagram, pr.wishlist
    FROM assignments a JOIN profiles pr ON pr.user_id = a.receiver_id
    WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId}`;
  return rows[0] ? toProfile(rows[0]) : undefined;
}

/**
 * Saves a day's draw in one transaction. It only goes through if the day is
 * still undrawn, the caller organizes it, and the participant list is exactly
 * the one the pairs were drawn from (nobody joined or left meanwhile).
 */
export async function saveDraw(dayId: string, organizerId: string, pairs: Pair[]): Promise<boolean> {
  const givers = pairs.map((p) => p.giverId);
  const receivers = pairs.map((p) => p.receiverId);
  const [marked, inserted] = await sql().transaction([
    sql()`
      UPDATE santa_days d SET drawn_at = now()
      FROM exchanges e
      WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
        AND d.drawn_at IS NULL
        AND (SELECT array_agg(user_id ORDER BY user_id) FROM participants WHERE day_id = ${dayId}::uuid)
          = (SELECT array_agg(g ORDER BY g) FROM unnest(${givers}::text[]) AS g)
      RETURNING d.id`,
    // now() is fixed for the whole transaction, so this only inserts if the update above happened.
    sql()`
      INSERT INTO assignments (day_id, giver_id, receiver_id)
      SELECT ${dayId}::uuid, g, r FROM unnest(${givers}::text[], ${receivers}::text[]) AS t(g, r)
      WHERE (SELECT drawn_at FROM santa_days WHERE id = ${dayId}::uuid) = now()
      RETURNING giver_id`,
  ]);
  return marked.length === 1 && inserted.length === pairs.length;
}

/** Undoes a day's draw so people can join or leave and it can be redrawn. Organizer only. */
export async function resetDraw(dayId: string, organizerId: string): Promise<boolean> {
  const [reset] = await sql().transaction([
    sql()`
      UPDATE santa_days d SET drawn_at = NULL
      FROM exchanges e
      WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
        AND d.drawn_at IS NOT NULL
      RETURNING d.id`,
    sql()`
      DELETE FROM assignments a USING santa_days d, exchanges e
      WHERE a.day_id = ${dayId}::uuid AND d.id = a.day_id AND e.id = d.exchange_id
        AND e.organizer_id = ${organizerId}`,
  ]);
  return reset.length === 1;
}
