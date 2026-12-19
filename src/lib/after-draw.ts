import { sql } from "@/lib/db";

/*
 * Everything that happens in a session after names are drawn: anonymous
 * questions, wishlist claims, gift status, guessing your Santa, the reveal
 * with thank-yous, and the photo wall. Server-side only.
 *
 * Privacy rules kept here, not in the pages:
 * - a receiver never learns who asked them a question, or what was claimed
 *   from their wishlist;
 * - the organizer only sees how many gifts are bought, never whose;
 * - who gave to whom is only returned once the session is revealed.
 */

export type GiftStatus = "" | "bought" | "given";
export const GIFT_STATUSES: GiftStatus[] = ["", "bought", "given"];

export interface Question {
  id: string;
  question: string;
  answer: string;
}

const MAX_QUESTIONS = 10;

/* ---------- Questions ---------- */

/** A Santa asks the person they drew a question. False if they have no match there or asked too many. */
export async function askQuestion(dayId: string, giverId: string, question: string): Promise<"ok" | "nomatch" | "toomany"> {
  const rows = await sql()`
    INSERT INTO santa_questions (day_id, giver_id, question)
    SELECT a.day_id, a.giver_id, ${question}
    FROM assignments a
    WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId}
      AND (SELECT count(*) FROM santa_questions q WHERE q.day_id = a.day_id AND q.giver_id = a.giver_id) < ${MAX_QUESTIONS}
    RETURNING id`;
  if (rows.length > 0) return "ok";
  const match = await sql()`SELECT 1 FROM assignments WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId}`;
  return match.length ? "toomany" : "nomatch";
}

/** The receiver answers a question their Santa asked. Only the person it was asked of can answer. */
export async function answerQuestion(questionId: string, receiverId: string, answer: string): Promise<boolean> {
  const rows = await sql()`
    UPDATE santa_questions q SET answer = ${answer}, answered_at = now()
    FROM assignments a
    WHERE q.id = ${questionId}::uuid AND a.day_id = q.day_id AND a.giver_id = q.giver_id
      AND a.receiver_id = ${receiverId}
    RETURNING q.id`;
  return rows.length > 0;
}

/** Questions this Santa asked, with answers. */
export async function fetchQuestionsAsked(dayId: string, giverId: string): Promise<Question[]> {
  const rows = await sql()`
    SELECT id, question, answer FROM santa_questions
    WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId} ORDER BY created_at`;
  return rows.map((row) => ({ id: row.id as string, question: row.question as string, answer: row.answer as string }));
}

/** Questions asked of this receiver. Never says who asked. */
export async function fetchQuestionsForMe(dayId: string, receiverId: string): Promise<Question[]> {
  const rows = await sql()`
    SELECT q.id, q.question, q.answer FROM santa_questions q
    JOIN assignments a ON a.day_id = q.day_id AND a.giver_id = q.giver_id
    WHERE q.day_id = ${dayId}::uuid AND a.receiver_id = ${receiverId} ORDER BY q.created_at`;
  return rows.map((row) => ({ id: row.id as string, question: row.question as string, answer: row.answer as string }));
}

/* ---------- Wishlist claims ---------- */

/**
 * "I'll get this": a Santa claims an item from their match's wishlist. Fails
 * if another Santa got there first. Claims are per wishlist owner, so Santas
 * from other sessions see them too.
 */
export async function claimWish(dayId: string, giverId: string, itemKey: string): Promise<boolean> {
  const rows = await sql()`
    INSERT INTO wishlist_claims (day_id, giver_id, owner_id, item_key)
    SELECT a.day_id, a.giver_id, a.receiver_id, ${itemKey}
    FROM assignments a WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId}
    ON CONFLICT (owner_id, item_key) DO NOTHING
    RETURNING item_key`;
  return rows.length > 0;
}

export async function unclaimWish(dayId: string, giverId: string, itemKey: string): Promise<void> {
  await sql()`
    DELETE FROM wishlist_claims
    WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId} AND item_key = ${itemKey}`;
}

/** Claims on the wishlist of the person this Santa drew: which are theirs, which another Santa's. */
export async function fetchClaimsForGiver(dayId: string, giverId: string): Promise<{ key: string; mine: boolean }[]> {
  const rows = await sql()`
    SELECT c.item_key, (c.day_id = a.day_id AND c.giver_id = a.giver_id) AS mine
    FROM assignments a JOIN wishlist_claims c ON c.owner_id = a.receiver_id
    WHERE a.day_id = ${dayId}::uuid AND a.giver_id = ${giverId}`;
  return rows.map((row) => ({ key: row.item_key as string, mine: row.mine as boolean }));
}

/* ---------- Gift status ---------- */

export async function setGiftStatus(dayId: string, giverId: string, status: GiftStatus): Promise<boolean> {
  const rows = await sql()`
    UPDATE assignments SET gift_status = ${status}
    WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId} RETURNING giver_id`;
  return rows.length > 0;
}

export async function fetchGiftStatus(dayId: string, giverId: string): Promise<GiftStatus> {
  const rows = await sql()`SELECT gift_status FROM assignments WHERE day_id = ${dayId}::uuid AND giver_id = ${giverId}`;
  return ((rows[0]?.gift_status as string) ?? "") as GiftStatus;
}

/** How many gifts in a session are not bought yet, bought, and handed over. Counts only. */
export async function fetchGiftCounts(dayId: string): Promise<{ none: number; bought: number; given: number }> {
  const rows = await sql()`
    SELECT count(*) FILTER (WHERE gift_status = '')::int AS none,
           count(*) FILTER (WHERE gift_status = 'bought')::int AS bought,
           count(*) FILTER (WHERE gift_status = 'given')::int AS given
    FROM assignments WHERE day_id = ${dayId}::uuid`;
  return { none: rows[0].none as number, bought: rows[0].bought as number, given: rows[0].given as number };
}

/* ---------- Guess, reveal and thanks ---------- */

/** A receiver guesses who their Santa is. Only before the reveal, and only someone else in the session. */
export async function saveGuess(dayId: string, userId: string, guessedId: string): Promise<boolean> {
  const rows = await sql()`
    INSERT INTO santa_guesses (day_id, user_id, guessed_id)
    SELECT a.day_id, a.receiver_id, ${guessedId}
    FROM assignments a
    JOIN santa_days d ON d.id = a.day_id
    WHERE a.day_id = ${dayId}::uuid AND a.receiver_id = ${userId} AND ${guessedId} <> ${userId}
      AND d.revealed_at IS NULL AND d.day >= current_date
      AND EXISTS (SELECT 1 FROM participants p WHERE p.day_id = a.day_id AND p.user_id = ${guessedId})
    ON CONFLICT (day_id, user_id) DO UPDATE SET guessed_id = EXCLUDED.guessed_id
    RETURNING user_id`;
  return rows.length > 0;
}

export async function fetchMyGuess(dayId: string, userId: string): Promise<string | null> {
  const rows = await sql()`SELECT guessed_id FROM santa_guesses WHERE day_id = ${dayId}::uuid AND user_id = ${userId}`;
  return (rows[0]?.guessed_id as string | undefined) ?? null;
}

/** The organizer shows everyone who was whose Santa. */
export async function revealDay(dayId: string, organizerId: string): Promise<boolean> {
  const rows = await sql()`
    UPDATE santa_days d SET revealed_at = now()
    FROM exchanges e
    WHERE d.id = ${dayId}::uuid AND e.id = d.exchange_id AND e.organizer_id = ${organizerId}
      AND d.drawn_at IS NOT NULL AND d.revealed_at IS NULL
    RETURNING d.id`;
  return rows.length > 0;
}

export interface RevealPair {
  giverId: string;
  giverName: string;
  receiverId: string;
  receiverName: string;
  /** Who the receiver guessed, if they did. */
  guessedName: string | null;
  guessedRight: boolean;
  /** The receiver's thank-you note to their Santa. */
  thanks: string;
}

/** Who gave to whom, with guesses and thank-yous. Only once the session is revealed. */
export async function fetchReveal(dayId: string): Promise<RevealPair[] | undefined> {
  const day = await sql()`
    SELECT 1 FROM santa_days
    WHERE id = ${dayId}::uuid AND drawn_at IS NOT NULL AND (revealed_at IS NOT NULL OR day < current_date)`;
  if (day.length === 0) return undefined;
  const rows = await sql()`
    SELECT a.giver_id, gp.name AS giver_name, a.receiver_id, rp.name AS receiver_name,
           g.guessed_id, guessed.name AS guessed_name, a.thanks
    FROM assignments a
    JOIN profiles gp ON gp.user_id = a.giver_id
    JOIN profiles rp ON rp.user_id = a.receiver_id
    LEFT JOIN santa_guesses g ON g.day_id = a.day_id AND g.user_id = a.receiver_id
    LEFT JOIN profiles guessed ON guessed.user_id = g.guessed_id
    WHERE a.day_id = ${dayId}::uuid
    ORDER BY rp.name`;
  return rows.map((row) => ({
    giverId: row.giver_id as string,
    giverName: row.giver_name as string,
    receiverId: row.receiver_id as string,
    receiverName: row.receiver_name as string,
    guessedName: (row.guessed_name as string | null) ?? null,
    guessedRight: row.guessed_id === row.giver_id,
    thanks: (row.thanks as string) ?? "",
  }));
}

/** The receiver thanks their Santa, after the reveal. */
export async function saveThanks(dayId: string, receiverId: string, thanks: string): Promise<boolean> {
  const rows = await sql()`
    UPDATE assignments a SET thanks = ${thanks}
    FROM santa_days d
    WHERE a.day_id = ${dayId}::uuid AND a.receiver_id = ${receiverId} AND d.id = a.day_id
      AND (d.revealed_at IS NOT NULL OR d.day < current_date)
    RETURNING a.giver_id`;
  return rows.length > 0;
}

/* ---------- Photos ---------- */

export interface Photo {
  id: string;
  caption: string;
  /** An Instagram post's short code, when this is a linked post instead of an upload. */
  instagram: string;
  name: string;
  userId: string;
}

const MAX_PHOTOS = 40;

/** Whether this person may see and add photos: they're in the session, or organize it. */
export async function canSeePhotos(dayId: string, userId: string): Promise<boolean> {
  const rows = await sql()`
    SELECT 1 FROM santa_days d JOIN exchanges e ON e.id = d.exchange_id
    WHERE d.id = ${dayId}::uuid
      AND (e.organizer_id = ${userId}
           OR EXISTS (SELECT 1 FROM participants p WHERE p.day_id = d.id AND p.user_id = ${userId}))`;
  return rows.length > 0;
}

/** Adds an uploaded photo (base64 JPEG), or an Instagram post by its short code. */
export async function addPhoto(
  dayId: string,
  userId: string,
  caption: string,
  photo: { data: string } | { instagram: string },
): Promise<"ok" | "full" | "denied"> {
  if (!(await canSeePhotos(dayId, userId))) return "denied";
  const data = "data" in photo ? photo.data : "";
  const link = "instagram" in photo ? photo.instagram : "";
  const rows = await sql()`
    INSERT INTO session_photos (day_id, user_id, caption, data, link)
    SELECT ${dayId}::uuid, ${userId}, ${caption}, ${data}, ${link}
    WHERE (SELECT count(*) FROM session_photos WHERE day_id = ${dayId}::uuid) < ${MAX_PHOTOS}
    RETURNING id`;
  return rows.length ? "ok" : "full";
}

export async function fetchPhotos(dayId: string): Promise<Photo[]> {
  const rows = await sql()`
    SELECT s.id, s.caption, s.link, s.user_id, COALESCE(pr.name, '') AS name
    FROM session_photos s LEFT JOIN profiles pr ON pr.user_id = s.user_id
    WHERE s.day_id = ${dayId}::uuid ORDER BY s.created_at`;
  return rows.map((row) => ({
    id: row.id as string,
    caption: row.caption as string,
    instagram: (row.link as string) ?? "",
    name: row.name as string,
    userId: row.user_id as string,
  }));
}

/** A photo's JPEG, if this person may see it. */
export async function fetchPhotoData(photoId: string, userId: string): Promise<string | undefined> {
  const rows = await sql()`SELECT day_id, data FROM session_photos WHERE id = ${photoId}::uuid`;
  if (!rows[0] || !rows[0].data || !(await canSeePhotos(rows[0].day_id as string, userId))) return undefined;
  return rows[0].data as string;
}

/** Removes a photo: whoever posted it, or the organizer. */
export async function deletePhoto(photoId: string, userId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM session_photos s USING santa_days d, exchanges e
    WHERE s.id = ${photoId}::uuid AND d.id = s.day_id AND e.id = d.exchange_id
      AND (s.user_id = ${userId} OR e.organizer_id = ${userId})
    RETURNING s.id`;
  return rows.length > 0;
}

/* ---------- Reminders ---------- */

export interface ReminderSession {
  dayId: string;
  /** True when the session is today (it was added after yesterday's run). */
  today: boolean;
  exchangeName: string;
  inviteCode: string;
  date: string;
  gym: string;
  address: string;
  startTime: string;
  endTime: string;
  drawn: boolean;
  organizerEmail: string;
  people: { userId: string; name: string; email: string; recipientName: string; giftStatus: GiftStatus; openQuestions: number }[];
}

/**
 * Sessions happening tomorrow, or today if they missed yesterday's run (for
 * example, added late), that haven't had their reminder yet. Marks them
 * reminded, so a second run sends nothing.
 */
export async function takeTomorrowsSessions(): Promise<ReminderSession[]> {
  const days = await sql()`
    UPDATE santa_days d SET reminded_at = now()
    FROM exchanges e
    WHERE e.id = d.exchange_id AND d.day IN (current_date, current_date + 1) AND d.reminded_at IS NULL
    RETURNING d.id, e.name, e.invite_code, e.organizer_id, to_char(d.day, 'YYYY-MM-DD') AS date,
              d.gym, d.address, d.start_time, d.end_time, d.drawn_at IS NOT NULL AS drawn,
              d.day = current_date AS today`;
  const sessions: ReminderSession[] = [];
  for (const day of days) {
    const people = await sql()`
      SELECT p.user_id, COALESCE(NULLIF(pr.name, ''), u.name, '') AS name, u.email,
             COALESCE(rp.name, '') AS recipient_name, COALESCE(a.gift_status, '') AS gift_status,
             (SELECT count(*)::int FROM santa_questions q JOIN assignments qa
                ON qa.day_id = q.day_id AND qa.giver_id = q.giver_id
              WHERE q.day_id = p.day_id AND qa.receiver_id = p.user_id AND q.answer = '') AS open_questions
      FROM participants p
      JOIN neon_auth."user" u ON u.id::text = p.user_id
      LEFT JOIN profiles pr ON pr.user_id = p.user_id
      LEFT JOIN assignments a ON a.day_id = p.day_id AND a.giver_id = p.user_id
      LEFT JOIN profiles rp ON rp.user_id = a.receiver_id
      WHERE p.day_id = ${day.id as string}::uuid`;
    const organizer = await sql()`SELECT email FROM neon_auth."user" WHERE id::text = ${day.organizer_id as string}`;
    sessions.push({
      dayId: day.id as string,
      today: day.today as boolean,
      exchangeName: day.name as string,
      inviteCode: day.invite_code as string,
      date: day.date as string,
      gym: (day.gym as string) ?? "",
      address: (day.address as string) ?? "",
      startTime: (day.start_time as string) ?? "",
      endTime: (day.end_time as string) ?? "",
      drawn: day.drawn as boolean,
      organizerEmail: (organizer[0]?.email as string) ?? "",
      people: people
        .filter((row) => row.email)
        .map((row) => ({
          userId: row.user_id as string,
          name: row.name as string,
          email: row.email as string,
          recipientName: row.recipient_name as string,
          giftStatus: row.gift_status as GiftStatus,
          openQuestions: row.open_questions as number,
        })),
    });
  }
  return sessions;
}

/* ---------- Calendar ---------- */

/** A session's details for its calendar file, if this person is in it or organizes it. */
export async function fetchCalendarSession(dayId: string, userId: string) {
  if (!(await canSeePhotos(dayId, userId))) return undefined;
  const rows = await sql()`
    SELECT to_char(d.day, 'YYYY-MM-DD') AS date, d.start_time, d.end_time, d.gym, d.address, e.name, e.budget
    FROM santa_days d JOIN exchanges e ON e.id = d.exchange_id WHERE d.id = ${dayId}::uuid`;
  const row = rows[0];
  if (!row || !row.start_time || !row.end_time) return undefined;
  return {
    date: row.date as string,
    startTime: row.start_time as string,
    endTime: row.end_time as string,
    gym: (row.gym as string) ?? "",
    address: (row.address as string) ?? "",
    groupName: row.name as string,
    budget: (row.budget as string) ?? "",
  };
}
