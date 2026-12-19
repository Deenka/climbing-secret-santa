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

-- Where the group climbs, used for gym gift card ideas.
ALTER TABLE exchanges ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT '';

-- What someone climbs, so gift ideas fit them. All optional.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS styles text[] NOT NULL DEFAULT '{}';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS level text NOT NULL DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS has_already text NOT NULL DEFAULT '';

-- Gift ideas suggested to each Santa for a day. An idea is suggested to only
-- one Santa per day, so people in the same circle don't buy the same thing.
-- A Santa marks one idea as "I'll get this". Resetting the draw deletes the
-- assignments, and these ideas with them.
CREATE TABLE IF NOT EXISTS gift_ideas (
  day_id     uuid NOT NULL,
  giver_id   text NOT NULL,
  idea_key   text NOT NULL,
  title      text NOT NULL,
  why        text NOT NULL DEFAULT '',
  price      numeric,
  url        text,
  source     text NOT NULL DEFAULT 'catalog',
  chosen     boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day_id, giver_id, idea_key),
  UNIQUE (day_id, idea_key),
  FOREIGN KEY (day_id, giver_id) REFERENCES assignments (day_id, giver_id) ON DELETE CASCADE
);

-- Each Santa picks at most one idea per day.
CREATE UNIQUE INDEX IF NOT EXISTS gift_ideas_one_choice ON gift_ideas (day_id, giver_id) WHERE chosen;

-- Messages sent through the goat: bug reports, ideas, notes to the organizer
-- of the app, and requests to connect someone's own AI agent. Only people
-- listed in ADMIN_EMAILS can read them, on /feedback.
CREATE TABLE IF NOT EXISTS feedback (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text NOT NULL CHECK (kind IN ('bug', 'idea', 'message', 'agent')),
  message    text NOT NULL,
  contact    text NOT NULL DEFAULT '',
  page       text NOT NULL DEFAULT '',
  user_id    text,
  user_name  text NOT NULL DEFAULT '',
  user_email text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS feedback_created ON feedback (created_at DESC);

-- Where and when the crew climbs. The group's usual gym fills in each new day;
-- the organizer can change any day's gym and time. Times are "HH:MM", or ''.
ALTER TABLE exchanges ADD COLUMN IF NOT EXISTS gym text NOT NULL DEFAULT '';
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS gym text NOT NULL DEFAULT '';
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS start_time text NOT NULL DEFAULT '';
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS end_time text NOT NULL DEFAULT '';

-- Several sessions can share a date (e.g. 11:00 at one gym, 19:00 at
-- another), so a date is no longer unique within a group. Each session can
-- carry the gym's address and map position.
ALTER TABLE santa_days DROP CONSTRAINT IF EXISTS santa_days_exchange_id_day_key;
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS lat double precision;
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS lng double precision;
CREATE INDEX IF NOT EXISTS santa_days_exchange_day ON santa_days (exchange_id, day);

-- The group's usual gym is picked on the map once, with its address and
-- pin, and every new session starts there.
ALTER TABLE exchanges ADD COLUMN IF NOT EXISTS gym_address text NOT NULL DEFAULT '';
ALTER TABLE exchanges ADD COLUMN IF NOT EXISTS gym_lat double precision;
ALTER TABLE exchanges ADD COLUMN IF NOT EXISTS gym_lng double precision;

-- A few words about yourself for your Secret Santa (sizes, favourite
-- crag, what you're projecting, allergies...).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS about text NOT NULL DEFAULT '';

-- ---------- After the draw ----------

-- The Santa marks the present: '' (not yet), 'bought' or 'given'. Only
-- counts are shown to the organizer, never who.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS gift_status text NOT NULL DEFAULT '';
-- A thank-you note from the receiver to their Santa, after the reveal.
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS thanks text NOT NULL DEFAULT '';

-- When the organizer revealed who was whose Santa. A session is also
-- revealed once its date has passed.
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS revealed_at timestamptz;
-- When the "tomorrow" reminder emails went out, so they go out once.
ALTER TABLE santa_days ADD COLUMN IF NOT EXISTS reminded_at timestamptz;

-- Anonymous questions from a Santa to the person they drew. The receiver
-- sees the question, never who asked. Thrown away with the draw.
CREATE TABLE IF NOT EXISTS santa_questions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id      uuid NOT NULL,
  giver_id    text NOT NULL,
  question    text NOT NULL,
  answer      text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  FOREIGN KEY (day_id, giver_id) REFERENCES assignments (day_id, giver_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS santa_questions_day ON santa_questions (day_id);

-- Wishlist items a Santa said they'll get, so two Santas don't buy the
-- same thing. Never shown to the wishlist's owner.
CREATE TABLE IF NOT EXISTS wishlist_claims (
  day_id     uuid NOT NULL,
  giver_id   text NOT NULL,
  owner_id   text NOT NULL,
  item_key   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, item_key),
  FOREIGN KEY (day_id, giver_id) REFERENCES assignments (day_id, giver_id) ON DELETE CASCADE
);

-- Who a receiver thinks their Santa is, guessed before the reveal.
CREATE TABLE IF NOT EXISTS santa_guesses (
  day_id     uuid NOT NULL,
  user_id    text NOT NULL,
  guessed_id text NOT NULL,
  PRIMARY KEY (day_id, user_id),
  FOREIGN KEY (day_id, user_id) REFERENCES assignments (day_id, receiver_id) ON DELETE CASCADE
);

-- Photos from a session, seen by the people in it and the organizer.
-- Resized in the browser first, stored as base64 JPEG.
CREATE TABLE IF NOT EXISTS session_photos (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id     uuid NOT NULL REFERENCES santa_days (id) ON DELETE CASCADE,
  user_id    text NOT NULL,
  caption    text NOT NULL DEFAULT '',
  data       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_photos_day ON session_photos (day_id, created_at);

-- A photo can instead be an Instagram post (for big photos, or ones
-- already posted): its link, shown embedded on the wall.
ALTER TABLE session_photos ADD COLUMN IF NOT EXISTS link text NOT NULL DEFAULT '';
