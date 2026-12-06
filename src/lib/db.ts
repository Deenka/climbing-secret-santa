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

export interface Exchange {
  id: string;
  inviteCode: string;
  name: string;
  budget: string;
  date: string | null;
  organizerId: string;
  drawn: boolean;
}

export interface Participant {
  userId: string;
  name: string;
  instagram: string;
  wishlist: string;
}

/** An exchange in someone's list on the home page. */
export interface ExchangeSummary extends Exchange {
  participantCount: number;
  joined: boolean;
}

const EXCHANGE_COLUMNS = `id, invite_code, name, budget, to_char(exchange_date, 'YYYY-MM-DD') AS exchange_date,
  organizer_id, drawn_at IS NOT NULL AS drawn`;

function toExchange(row: Row): Exchange {
  return {
    id: row.id as string,
    inviteCode: row.invite_code as string,
    name: row.name as string,
    budget: row.budget as string,
    date: (row.exchange_date as string | null) ?? null,
    organizerId: row.organizer_id as string,
    drawn: row.drawn as boolean,
  };
}

function toParticipant(row: Row): Participant {
  return {
    userId: row.user_id as string,
    name: row.name as string,
    instagram: row.instagram as string,
    wishlist: row.wishlist as string,
  };
}

export async function insertExchange(input: {
  inviteCode: string;
  name: string;
  budget: string;
  date: string | null;
  organizerId: string;
}): Promise<void> {
  await sql()`
    INSERT INTO exchanges (invite_code, name, budget, exchange_date, organizer_id)
    VALUES (${input.inviteCode}, ${input.name}, ${input.budget}, ${input.date}::date, ${input.organizerId})`;
}

export async function fetchExchangeByCode(code: string): Promise<Exchange | undefined> {
  const rows = await sql().query(`SELECT ${EXCHANGE_COLUMNS} FROM exchanges WHERE invite_code = $1`, [code]);
  return rows[0] ? toExchange(rows[0]) : undefined;
}

/** Exchanges the user organizes or has joined, newest first. */
export async function fetchUserExchanges(userId: string): Promise<ExchangeSummary[]> {
  const rows = await sql().query(
    `SELECT ${EXCHANGE_COLUMNS},
       (SELECT count(*)::int FROM participants p WHERE p.exchange_id = e.id) AS participant_count,
       EXISTS (SELECT 1 FROM participants p WHERE p.exchange_id = e.id AND p.user_id = $1) AS joined
     FROM exchanges e
     WHERE e.organizer_id = $1
        OR EXISTS (SELECT 1 FROM participants p WHERE p.exchange_id = e.id AND p.user_id = $1)
     ORDER BY e.created_at DESC`,
    [userId],
  );
  return rows.map((row) => ({
    ...toExchange(row),
    participantCount: row.participant_count as number,
    joined: row.joined as boolean,
  }));
}

export async function fetchParticipants(exchangeId: string): Promise<Participant[]> {
  const rows = await sql()`
    SELECT user_id, name, instagram, wishlist FROM participants
    WHERE exchange_id = ${exchangeId}::uuid
    ORDER BY joined_at`;
  return rows.map(toParticipant);
}

/** The person this giver buys for. Only ever looked up for the signed-in giver. */
export async function fetchRecipient(exchangeId: string, giverId: string): Promise<Participant | undefined> {
  const rows = await sql()`
    SELECT p.user_id, p.name, p.instagram, p.wishlist
    FROM assignments a
    JOIN participants p ON p.exchange_id = a.exchange_id AND p.user_id = a.receiver_id
    WHERE a.exchange_id = ${exchangeId}::uuid AND a.giver_id = ${giverId}`;
  return rows[0] ? toParticipant(rows[0]) : undefined;
}

export type JoinResult = "ok" | "handle-taken" | "closed";

/**
 * Adds or updates the user's entry. New entries are only accepted before the
 * draw; after it, people already in can still update their wishlist.
 */
export async function upsertParticipant(
  exchangeId: string,
  entry: Participant,
): Promise<JoinResult> {
  try {
    const rows = await sql()`
      INSERT INTO participants (exchange_id, user_id, name, instagram, wishlist)
      SELECT ${exchangeId}::uuid, ${entry.userId}, ${entry.name}, ${entry.instagram}, ${entry.wishlist}
      WHERE EXISTS (SELECT 1 FROM exchanges WHERE id = ${exchangeId}::uuid AND drawn_at IS NULL)
         OR EXISTS (SELECT 1 FROM participants WHERE exchange_id = ${exchangeId}::uuid AND user_id = ${entry.userId})
      ON CONFLICT (exchange_id, user_id)
        DO UPDATE SET name = EXCLUDED.name, instagram = EXCLUDED.instagram, wishlist = EXCLUDED.wishlist
      RETURNING user_id`;
    return rows.length > 0 ? "ok" : "closed";
  } catch (error) {
    // 23505 = unique_violation: someone else in this exchange has that handle.
    if ((error as { code?: string }).code === "23505") return "handle-taken";
    throw error;
  }
}

/** Removes the user from an exchange, but only before the draw. */
export async function deleteParticipant(exchangeId: string, userId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM participants
    WHERE exchange_id = ${exchangeId}::uuid AND user_id = ${userId}
      AND EXISTS (SELECT 1 FROM exchanges WHERE id = ${exchangeId}::uuid AND drawn_at IS NULL)
    RETURNING user_id`;
  return rows.length > 0;
}

/**
 * Saves a draw in one transaction. It only goes through if the exchange is
 * still undrawn, the caller is its organizer, and the participant list is
 * exactly the one the pairs were drawn from (nobody joined or left meanwhile).
 * Returns whether it was saved.
 */
export async function saveDraw(exchangeId: string, organizerId: string, pairs: Pair[]): Promise<boolean> {
  const givers = pairs.map((p) => p.giverId);
  const receivers = pairs.map((p) => p.receiverId);
  const [marked, inserted] = await sql().transaction([
    sql()`
      UPDATE exchanges SET drawn_at = now()
      WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId} AND drawn_at IS NULL
        AND (SELECT array_agg(user_id ORDER BY user_id) FROM participants WHERE exchange_id = ${exchangeId}::uuid)
          = (SELECT array_agg(g ORDER BY g) FROM unnest(${givers}::text[]) AS g)
      RETURNING id`,
    // now() is fixed for the whole transaction, so this only inserts if the update above happened.
    sql()`
      INSERT INTO assignments (exchange_id, giver_id, receiver_id)
      SELECT ${exchangeId}::uuid, g, r FROM unnest(${givers}::text[], ${receivers}::text[]) AS t(g, r)
      WHERE (SELECT drawn_at FROM exchanges WHERE id = ${exchangeId}::uuid) = now()
      RETURNING giver_id`,
  ]);
  return marked.length === 1 && inserted.length === pairs.length;
}

/** Undoes a draw so people can join or leave and it can be redrawn. Organizer only. */
export async function resetDraw(exchangeId: string, organizerId: string): Promise<boolean> {
  const [reset] = await sql().transaction([
    sql()`
      UPDATE exchanges SET drawn_at = NULL
      WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId} AND drawn_at IS NOT NULL
      RETURNING id`,
    sql()`
      DELETE FROM assignments
      WHERE exchange_id = ${exchangeId}::uuid
        AND EXISTS (SELECT 1 FROM exchanges WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId})`,
  ]);
  return reset.length === 1;
}

/** Deletes an exchange and everything in it. Organizer only. */
export async function deleteExchange(exchangeId: string, organizerId: string): Promise<boolean> {
  const rows = await sql()`
    DELETE FROM exchanges WHERE id = ${exchangeId}::uuid AND organizer_id = ${organizerId} RETURNING id`;
  return rows.length > 0;
}
