-- Tables for the climbing Secret Santa. Run with: npm run db:setup
-- Safe to run again: every statement only creates what is missing.

-- Everyone's Instagram handle and wishlist, filled in when they create an account.
CREATE TABLE IF NOT EXISTS profiles (
  user_id    text PRIMARY KEY,
  name       text NOT NULL,
  instagram  text NOT NULL UNIQUE,
  wishlist   text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- A Secret Santa, e.g. "Crag crew 2026". Friends open it with its invite code.
CREATE TABLE IF NOT EXISTS exchanges (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_code  text NOT NULL UNIQUE,
  name         text NOT NULL,
  budget       text NOT NULL DEFAULT '',
  organizer_id text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- The climbing days the organizer picked. Each day has its own draw among
-- the people who join that day.
CREATE TABLE IF NOT EXISTS santa_days (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exchange_id uuid NOT NULL REFERENCES exchanges (id) ON DELETE CASCADE,
  day         date NOT NULL,
  -- Set when names are drawn for this day. Nobody can join or leave after that.
  drawn_at    timestamptz,
  UNIQUE (exchange_id, day)
);

-- Only people who said "I'm in" for a day have a row here, so only they are matched.
CREATE TABLE IF NOT EXISTS participants (
  day_id    uuid NOT NULL REFERENCES santa_days (id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES profiles (user_id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day_id, user_id)
);

-- Who gives a present to whom on a day. Each person gives once and receives once.
CREATE TABLE IF NOT EXISTS assignments (
  day_id      uuid NOT NULL,
  giver_id    text NOT NULL,
  receiver_id text NOT NULL,
  PRIMARY KEY (day_id, giver_id),
  UNIQUE (day_id, receiver_id),
  CHECK (giver_id <> receiver_id),
  FOREIGN KEY (day_id, giver_id) REFERENCES participants (day_id, user_id) ON DELETE CASCADE,
  FOREIGN KEY (day_id, receiver_id) REFERENCES participants (day_id, user_id) ON DELETE CASCADE
);
