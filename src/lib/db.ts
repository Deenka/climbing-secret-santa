import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import type { Pair } from "@/lib/draw";
import type { ClimbingStyle, Level } from "@/lib/gifts/catalog";
import type { Suggestion } from "@/lib/gifts/recommend";

/** SQL for the Neon Postgres database. Server-side only. */

let client: NeonQueryFunction<false, false> | undefined;

export function sql(): NeonQueryFunction<false, false> {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
    client = neon(url);
  }
  return client;
}

export type Row = Record<string, unknown>;

const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === "23505";

/* ---------- Profiles ---------- */

export interface Profile {
  userId: string;
  name: string;
  instagram: string;
  wishlist: string;
  /** What they climb (ids from CLIMBING_STYLES), for gift ideas. */
  styles: ClimbingStyle[];
  level: Level | "";
  /** Gear they already have or don't want. */
  hasAlready: string;
  /** A few words about themselves for their Secret Santa. */
  about: string;
}

const PROFILE_COLUMNS = "user_id, name, instagram, wishlist, styles, level, has_already, about";

function toProfile(row: Row): Profile {
  return {
    userId: row.user_id as string,
    name: row.name as string,
    instagram: row.instagram as string,
    wishlist: row.wishlist as string,
    styles: ((row.styles as string[] | null) ?? []) as ClimbingStyle[],
    level: ((row.level as string | null) ?? "") as Level | "",
    hasAlready: (row.has_already as string | null) ?? "",
    about: (row.about as string | null) ?? "",
  };
}

export async function fetchProfile(userId: string): Promise<Profile | undefined> {
  const rows = await sql().query(`SELECT ${PROFILE_COLUMNS} FROM profiles WHERE user_id = $1`, [userId]);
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
      INSERT INTO profiles (user_id, name, instagram, wishlist, styles, level, has_already, about)
      VALUES (${profile.userId}, ${profile.name}, ${profile.instagram}, ${profile.wishlist},
              ${profile.styles}, ${profile.level}, ${profile.hasAlready}, ${profile.about})
      ON CONFLICT (user_id)
        DO UPDATE SET name = EXCLUDED.name, instagram = EXCLUDED.instagram, wishlist = EXCLUDED.wishlist,
                      styles = EXCLUDED.styles, level = EXCLUDED.level, has_already = EXCLUDED.has_already, about = EXCLUDED.about`;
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
  /** Where the group climbs, for gym gift card ideas. */
  city: string;
  /** The gym the crew usually climbs at. New days start with it. */
  gym: string;
  /** That gym's address and map pin, when known. */
  gymAddress: string;
  gymLat: number | null;
  gymLng: number | null;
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
    city: (row.city as string | null) ?? "",
    gym: (row.gym as string | null) ?? "",
    gymAddress: (row.gym_address as string | null) ?? "",
    gymLat: row.gym_lat == null ? null : Number(row.gym_lat),
    gymLng: row.gym_lng == null ? null : Number(row.gym_lng),
    organizerId: row.organizer_id as string,
  };
}

export async function insertExchange(input: Omit<Exchange, "id">): Promise<void> {
  await sql()`
    INSERT INTO exchanges (invite_code, name, budget, city, gym, gym_address, gym_lat, gym_lng, organizer_id)
    VALUES (${input.inviteCode}, ${input.name}, ${input.budget}, ${input.city}, ${input.gym},
            ${input.gymAddress}, ${input.gymLat}, ${input.gymLng}, ${input.organizerId})`;
}

export async function fetchExchangeByCode(code: string): Promise<Exchange | undefined> {
  const rows = await sql()`SELECT id, invite_code, name, budget, city, gym, gym_address, gym_lat, gym_lng, organizer_id FROM exchanges WHERE invite_code = ${code}`;
  return rows[0] ? toExchange(rows[0]) : undefined;
}

/** Exchanges the user organizes or has joined a day of, newest first. */
export async function fetchUserExchanges(userId: string): Promise<ExchangeSummary[]> {
  const rows = await sql()`
    SELECT e.id, e.invite_code, e.name, e.budget, e.city, e.organizer_id,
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
  /** Where the crew climbs that day, e.g. "The Castle". May be empty. */
  gym: string;
  /** "18:00", or "" when not set. */
  startTime: string;
  endTime: string;
  /** The gym's street address, when known. */
  address: string;
  /** The gym's map position, when known. */
  lat: number | null;
  lng: number | null;
  drawn: boolean;
  /** Whose Santa was whom is shown: the organizer revealed it, or the date has passed. */
  revealed: boolean;
  participants: Pick<Profile, "userId" | "name" | "instagram">[];
}

export async function fetchDays(exchangeId: string): Promise<SantaDay[]> {
  const [days, people] = await Promise.all([
    sql()`
      SELECT id, to_char(day, 'YYYY-MM-DD') AS day, gym, start_time, end_time, address, lat, lng,
             drawn_at IS NOT NULL AS drawn,
             drawn_at IS NOT NULL AND (revealed_at IS NOT NULL OR day < current_date) AS revealed
      FROM santa_days WHERE exchange_id = ${exchangeId}::uuid ORDER BY day, start_time, gym`,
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
    gym: (day.gym as string) ?? "",
    startTime: (day.start_time as string) ?? "",
    endTime: (day.end_time as string) ?? "",
    address: (day.address as string) ?? "",
    lat: day.lat === null || day.lat === undefined ? null : Number(day.lat),
    lng: day.lng === null || day.lng === undefined ? null : Number(day.lng),
    drawn: day.drawn as boolean,
    revealed: day.revealed as boolean,
    participants: people
      .filter((person) => person.day_id === day.id)
      .map((person) => ({
        userId: person.user_id as string,
        name: person.name as string,
        instagram: person.instagram as string,
      })),
  }));
}

/**
 * Adds a Santa session on a date. Organizer only, and not in the past. A
 * date can have several sessions. The new one starts at the group's usual
 * gym (or the latest session's gym) and the latest session's time, so the
 * organizer only changes what's different. Returns the new session's id.
 */
export async function insertDay(exchangeId: string, organizerId: string, date: string): Promise<string | undefined> {
  const rows = await sql()`
    INSERT INTO santa_days (exchange_id, day, gym, address, lat, lng, start_time, end_time)
    SELECT e.id, ${date}::date,
           COALESCE(NULLIF(e.gym, ''), last.gym, ''),
           CASE WHEN e.gym = '' THEN COALESCE(last.address, '')
                ELSE COALESCE(NULLIF(e.gym_address, ''), same.address, '') END,
           CASE WHEN e.gym = '' THEN last.lat ELSE COALESCE(e.gym_lat, same.lat) END,
           CASE WHEN e.gym = '' THEN last.lng ELSE COALESCE(e.gym_lng, same.lng) END,
           COALESCE(last.start_time, ''), COALESCE(last.end_time, '')
    FROM exchanges e
    LEFT JOIN LATERAL (
      SELECT gym, address, lat, lng, start_time, end_time FROM santa_days d
      WHERE d.exchange_id = e.id ORDER BY d.day DESC, d.start_time DESC LIMIT 1
    ) last ON true
    LEFT JOIN LATERAL (
      SELECT gym, address, lat, lng FROM santa_days d
      WHERE d.exchange_id = e.id AND e.gym <> '' AND lower(d.gym) = lower(e.gym) ORDER BY d.day DESC LIMIT 1
    ) same ON true
    WHERE e.id = ${exchangeId}::uuid AND e.organizer_id = ${organizerId}
      AND ${date}::date >= current_date - 1
    RETURNING id`;
  return rows[0]?.id as string | undefined;
}

/** Removes a day and everyone's entry for it. Organizer only. */
export async function deleteDay(dayId: string, organizerId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM santa_days d USING exchanges e
    WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
    RETURNING d.id`;
  return rows.length > 0;
}

/*
 * Two sessions clash when they're on the same date and their times overlap.
 * A session with no start counts from 00:00 and one with no end until 24:00,
 * so an unfinished time never lets a clash slip through.
 */

export type JoinResult = "joined" | "drawn" | "clash" | "notime" | "already";

/**
 * Opts the user in for a session, as long as names haven't been drawn and
 * they aren't in another session at the same time (in any group).
 */
export async function joinDay(dayId: string, userId: string): Promise<{ result: JoinResult; clashWith?: string }> {
  const day = await sql()`SELECT start_time, end_time FROM santa_days WHERE id = ${dayId}::uuid`;
  if (day[0] && (!day[0].start_time || !day[0].end_time)) return { result: "notime" };
  const clash = await sql()`
    SELECT e.name, other.gym, other.start_time, other.end_time
    FROM santa_days d
    JOIN santa_days other ON other.day = d.day AND other.id <> d.id
    JOIN participants p ON p.day_id = other.id AND p.user_id = ${userId}
    JOIN exchanges e ON e.id = other.exchange_id
    WHERE d.id = ${dayId}::uuid
      AND COALESCE(NULLIF(other.start_time, ''), '00:00') < COALESCE(NULLIF(d.end_time, ''), '24:00')
      AND COALESCE(NULLIF(d.start_time, ''), '00:00') < COALESCE(NULLIF(other.end_time, ''), '24:00')
    LIMIT 1`;
  if (clash[0]) {
    const times = [clash[0].start_time, clash[0].end_time].filter(Boolean).join("–");
    const where = [clash[0].gym, times].filter(Boolean).join(", ");
    return { result: "clash", clashWith: `${clash[0].name}${where ? ` (${where})` : ""}` };
  }
  const rows = await sql()`
    INSERT INTO participants (day_id, user_id)
    SELECT id, ${userId} FROM santa_days WHERE id = ${dayId}::uuid AND drawn_at IS NULL
    ON CONFLICT DO NOTHING
    RETURNING user_id`;
  if (rows.length > 0) return { result: "joined" };
  const state = await sql()`SELECT drawn_at IS NOT NULL AS drawn FROM santa_days WHERE id = ${dayId}::uuid`;
  return { result: state[0]?.drawn ? "drawn" : "already" };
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
    SELECT pr.user_id, pr.name, pr.instagram, pr.wishlist, pr.styles, pr.level, pr.has_already, pr.about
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
      UPDATE santa_days d SET drawn_at = NULL, revealed_at = NULL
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

/** Renames the group and sets its budget, city and usual gym. Organizer only. */
export async function updateExchangeDetails(
  exchangeId: string,
  organizerId: string,
  details: Pick<Exchange, "name" | "budget" | "city" | "gym" | "gymAddress" | "gymLat" | "gymLng">,
): Promise<boolean> {
  const rows = await sql()`
    UPDATE exchanges
    SET name = ${details.name}, budget = ${details.budget}, city = ${details.city}, gym = ${details.gym},
        gym_address = ${details.gymAddress}, gym_lat = ${details.gymLat}, gym_lng = ${details.gymLng}
    WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId} RETURNING id`;
  return rows.length > 0;
}

/** Where a session happens: the gym, its address and map pin, and the time. */
export type DayDetails = Pick<SantaDay, "gym" | "address" | "lat" | "lng" | "startTime" | "endTime">;

/**
 * Sets where and when the crew climbs in a session. Organizer only; works
 * after the draw too. Refused if the new time would put someone who joined
 * in two overlapping sessions: returns their names then.
 */
export async function updateDayDetails(
  dayId: string,
  organizerId: string,
  details: DayDetails,
): Promise<{ saved: boolean; clashing?: string[] }> {
  const clashing = await sql()`
    SELECT DISTINCT pr.name
    FROM santa_days d
    JOIN participants p ON p.day_id = d.id
    JOIN participants q ON q.user_id = p.user_id AND q.day_id <> d.id
    JOIN santa_days other ON other.id = q.day_id AND other.day = d.day
    JOIN profiles pr ON pr.user_id = p.user_id
    WHERE d.id = ${dayId}::uuid
      AND COALESCE(NULLIF(other.start_time, ''), '00:00') < COALESCE(NULLIF(${details.endTime}, ''), '24:00')
      AND COALESCE(NULLIF(${details.startTime}, ''), '00:00') < COALESCE(NULLIF(other.end_time, ''), '24:00')`;
  if (clashing.length > 0) return { saved: false, clashing: clashing.map((row) => row.name as string) };
  const rows = await sql()`
    UPDATE santa_days d
    SET gym = ${details.gym}, address = ${details.address}, lat = ${details.lat}, lng = ${details.lng},
        start_time = ${details.startTime}, end_time = ${details.endTime}
    FROM exchanges e
    WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
    RETURNING d.id`;
  return { saved: rows.length > 0 };
}

/** A gym the group has used, with its address and pin when known. */
export interface KnownGym {
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

/** Gyms this group has used before, newest first, for picking a session's gym. */
export async function fetchGroupGyms(exchangeId: string): Promise<KnownGym[]> {
  const rows = await sql()`
    SELECT DISTINCT ON (lower(gym)) gym, address, lat, lng
    FROM santa_days WHERE exchange_id = ${exchangeId}::uuid AND gym <> ''
    ORDER BY lower(gym), (lat IS NOT NULL) DESC, day DESC`;
  return rows.map((row) => ({
    name: row.gym as string,
    address: (row.address as string) ?? "",
    lat: row.lat === null ? null : Number(row.lat),
    lng: row.lng === null ? null : Number(row.lng),
  }));
}

/* ---------- Gift ideas ---------- */

export interface StoredIdea extends Suggestion {
  chosen: boolean;
}

/**
 * Everything needed to suggest gifts for a giver on a day, or undefined if
 * they don't have a match there. Never returns who anyone else drew.
 */
export async function fetchGiftContext(
  dayId: string,
  giverId: string,
): Promise<{ recipient: Profile; budget: string; city: string } | undefined> {
  const rows = await sql()`
    SELECT pr.user_id, pr.name, pr.instagram, pr.wishlist, pr.styles, pr.level, pr.has_already, pr.about, e.budget, e.city
    FROM assignments a
    JOIN profiles pr ON pr.user_id = a.receiver_id
    JOIN santa_days d ON d.id = a.day_id
    JOIN exchanges e ON e.id = d.exchange_id
    WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId}`;
  const row = rows[0];
  return row ? { recipient: toProfile(row), budget: row.budget as string, city: row.city as string } : undefined;
}

/** Every idea already suggested on a day, to anyone. Titles only: no names. */
export async function fetchDayIdeaIndex(dayId: string, giverId: string): Promise<{ key: string; title: string; mine: boolean }[]> {
  const rows = await sql()`SELECT idea_key, title, giver_id FROM gift_ideas WHERE day_id = ${dayId}::uuid`;
  return rows.map((row) => ({ key: row.idea_key as string, title: row.title as string, mine: row.giver_id === giverId }));
}

/** The ideas suggested to one giver on a day, oldest first. */
export async function fetchMyIdeas(dayId: string, giverId: string): Promise<StoredIdea[]> {
  const rows = await sql()`
    SELECT idea_key, title, why, price, url, source, chosen FROM gift_ideas
    WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId}
    ORDER BY created_at, idea_key`;
  return rows.map((row) => ({
    key: row.idea_key as string,
    title: row.title as string,
    why: row.why as string,
    price: row.price === null ? null : Number(row.price),
    url: (row.url as string | null) ?? null,
    source: row.source as "catalog" | "ai",
    chosen: row.chosen as boolean,
  }));
}

/**
 * Saves new ideas for a giver. An idea someone else on the day already got
 * is skipped (UNIQUE (day_id, idea_key)), so two Santas never share one.
 * Returns how many were saved.
 */
export async function insertGiftIdeas(dayId: string, giverId: string, ideas: Suggestion[]): Promise<number> {
  if (ideas.length === 0) return 0;
  const rows = await sql()`
    INSERT INTO gift_ideas (day_id, giver_id, idea_key, title, why, price, url, source)
    SELECT ${dayId}::uuid, ${giverId}, i.key, i.title, i.why, i.price, i.url, i.source
    FROM unnest(
      ${ideas.map((i) => i.key)}::text[], ${ideas.map((i) => i.title)}::text[], ${ideas.map((i) => i.why)}::text[],
      ${ideas.map((i) => i.price)}::numeric[], ${ideas.map((i) => i.url)}::text[], ${ideas.map((i) => i.source)}::text[]
    ) AS i(key, title, why, price, url, source)
    WHERE EXISTS (SELECT 1 FROM assignments a WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId})
    ON CONFLICT DO NOTHING
    RETURNING idea_key`;
  return rows.length;
}

/** Marks one of the giver's ideas as the one they'll buy (or clears it when `key` is null). */
export async function chooseGiftIdea(dayId: string, giverId: string, key: string | null): Promise<boolean> {
  const [, chosen] = await sql().transaction([
    sql()`UPDATE gift_ideas SET chosen = false WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId} AND chosen`,
    sql()`
      UPDATE gift_ideas SET chosen = true
      WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId} AND idea_key = ${key ?? ""}
      RETURNING idea_key`,
  ]);
  return key === null || chosen.length > 0;
}

/* ---------- Feedback sent through the goat ---------- */

export const FEEDBACK_KINDS = ["bug", "idea", "message", "agent"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export interface Feedback {
  id: string;
  kind: FeedbackKind;
  message: string;
  contact: string;
  page: string;
  userName: string;
  userEmail: string;
  createdAt: string;
}

export async function insertFeedback(input: {
  kind: FeedbackKind;
  message: string;
  contact: string;
  page: string;
  userId: string | null;
  userName: string;
  userEmail: string;
}): Promise<void> {
  await sql()`
    INSERT INTO feedback (kind, message, contact, page, user_id, user_name, user_email)
    VALUES (${input.kind}, ${input.message}, ${input.contact}, ${input.page}, ${input.userId}, ${input.userName}, ${input.userEmail})`;
}

/** How many messages arrived in the last `minutes`, from this user or from anyone signed out. */
export async function recentFeedbackCount(userId: string | null, minutes: number): Promise<number> {
  const rows = userId
    ? await sql()`SELECT count(*)::int AS n FROM feedback WHERE user_id = ${userId} AND created_at > now() - make_interval(mins => ${minutes})`
    : await sql()`SELECT count(*)::int AS n FROM feedback WHERE user_id IS NULL AND created_at > now() - make_interval(mins => ${minutes})`;
  return Number(rows[0]?.n ?? 0);
}

export async function fetchFeedback(limit = 200): Promise<Feedback[]> {
  const rows = await sql()`
    SELECT id::text, kind, message, contact, page, user_name, user_email, created_at
    FROM feedback ORDER BY created_at DESC LIMIT ${limit}`;
  return rows.map((row) => ({
    id: String(row.id),
    kind: row.kind as FeedbackKind,
    message: String(row.message),
    contact: String(row.contact),
    page: String(row.page),
    userName: String(row.user_name),
    userEmail: String(row.user_email),
    createdAt: new Date(row.created_at as string).toISOString(),
  }));
}

export async function deleteFeedback(id: string): Promise<void> {
  await sql()`DELETE FROM feedback WHERE id = ${id}::uuid`;
}

/** What the "your match is ready" emails need: the group, the day and who joined it. */
export async function fetchDrawEmailContext(dayId: string): Promise<
  | {
      exchangeName: string;
      inviteCode: string;
      budget: string;
      date: string;
      gym: string;
      address: string;
      startTime: string;
      endTime: string;
      people: { name: string; email: string }[];
    }
  | undefined
> {
  const rows = await sql()`
    SELECT e.name AS exchange_name, e.invite_code, e.budget, to_char(d.day, 'YYYY-MM-DD') AS date,
           d.gym, d.address, d.start_time, d.end_time,
           u.email, COALESCE(NULLIF(pr.name, ''), u.name, '') AS person_name
    FROM santa_days d
    JOIN exchanges e ON e.id = d.exchange_id
    JOIN participants p ON p.day_id = d.id
    JOIN neon_auth."user" u ON u.id::text = p.user_id::text
    LEFT JOIN profiles pr ON pr.user_id::text = p.user_id::text
    WHERE d.id = ${dayId}::uuid`;
  if (!rows[0]) return undefined;
  return {
    exchangeName: rows[0].exchange_name as string,
    inviteCode: rows[0].invite_code as string,
    budget: (rows[0].budget as string) ?? "",
    date: rows[0].date as string,
    gym: rows[0].gym as string,
    address: rows[0].address as string,
    startTime: rows[0].start_time as string,
    endTime: rows[0].end_time as string,
    people: rows.map((row) => ({ name: row.person_name as string, email: row.email as string })).filter((p) => p.email),
  };
}

/** A session the user is in, in any group: used to spot clashes before they press Join. */
export interface MySession {
  dayId: string;
  date: string;
  startTime: string;
  endTime: string;
  gym: string;
  drawn: boolean;
  groupName: string;
  inviteCode: string;
}

export async function fetchMySessions(userId: string): Promise<MySession[]> {
  const rows = await sql()`
    SELECT d.id, to_char(d.day, 'YYYY-MM-DD') AS date, d.start_time, d.end_time, d.gym,
           d.drawn_at IS NOT NULL AS drawn, e.name, e.invite_code
    FROM participants p
    JOIN santa_days d ON d.id = p.day_id
    JOIN exchanges e ON e.id = d.exchange_id
    WHERE p.user_id = ${userId} AND d.day >= current_date - 1
    ORDER BY d.day, d.start_time`;
  return rows.map((row) => ({
    dayId: row.id as string,
    date: row.date as string,
    startTime: row.start_time as string,
    endTime: row.end_time as string,
    gym: row.gym as string,
    drawn: row.drawn as boolean,
    groupName: row.name as string,
    inviteCode: row.invite_code as string,
  }));
}
