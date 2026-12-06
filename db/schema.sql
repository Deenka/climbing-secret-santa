-- Tables for the climbing Secret Santa. Run with: npm run db:setup
-- Safe to run again: every statement only creates what is missing.

-- One Secret Santa round, e.g. "Crag crew 2026". Friends join with its invite code.
CREATE TABLE IF NOT EXISTS exchanges (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code   text NOT NULL UNIQUE,
  name          text NOT NULL,
  budget        text NOT NULL DEFAULT '',
  exchange_date date,
  organizer_id  text NOT NULL,
  -- Set when the names are drawn. Nobody can join or leave after that.
  drawn_at      timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Only people who said "I'm in" have a row here, so only they are matched.
CREATE TABLE IF NOT EXISTS participants (
  exchange_id uuid NOT NULL REFERENCES exchanges (id) ON DELETE CASCADE,
  user_id     text NOT NULL,
  name        text NOT NULL,
  instagram   text NOT NULL,
  wishlist    text NOT NULL DEFAULT '',
  joined_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (exchange_id, user_id),
  UNIQUE (exchange_id, instagram)
);

-- Who gives a present to whom. Each person gives once and receives once.
CREATE TABLE IF NOT EXISTS assignments (
  exchange_id uuid NOT NULL,
  giver_id    text NOT NULL,
  receiver_id text NOT NULL,
  PRIMARY KEY (exchange_id, giver_id),
  UNIQUE (exchange_id, receiver_id),
  CHECK (giver_id <> receiver_id),
  FOREIGN KEY (exchange_id, giver_id) REFERENCES participants (exchange_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (exchange_id, receiver_id) REFERENCES participants (exchange_id, user_id) ON DELETE CASCADE
);
