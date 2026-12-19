# Climbing Secret Santa

[![Buy me a coffee on Ko-fi](https://img.shields.io/badge/Ko--fi-buy%20me%20a%20coffee-ff5e5b?logo=ko-fi&logoColor=white)](https://ko-fi.com/datadrivend)

A Secret Santa for a group of climbing friends.

1. Someone starts a Secret Santa and taps the days on a calendar when the crew climbs together. Each of those days is its own Secret Santa.
2. Friends create an account with their email (confirmed with an emailed code) **and** their Instagram handle, then open the invite link and join the days they'll be climbing. Only people who join a day are matched for that day.
3. Once a day has at least 3 people, the organizer draws names for it. Everyone on that day is placed in one random gift circle, so nobody draws themselves and no two people just swap presents.
4. Each person sees only who they're buying for, along with that person's Instagram handle, their "About me" note, their wishlist and what they already have. The organizer can't see anyone else's match either.
5. After the draw: anonymous questions to your match, "I'll get this" on their wishlist, guessing your own Santa, a reveal with thank-you notes, a photo wall, calendar buttons and reminder emails (see [After the draw](#after-the-draw)).

If someone drops out after a day's draw, the organizer resets that day, the person leaves, and the organizer draws again.

## Gift ideas

Once names are drawn, each Santa can tap **Suggest gift ideas** under their match:

- **Picked for climbers.** Ideas come from a built-in catalog (`src/lib/gifts/catalog.ts`):
  climbing gear, books and, always, at least one piece from
  [Scavenger](https://madebyscavenger.com), who make things from retired climbing rope.
- **Gym gift cards in your city.** The organizer sets the city; London, Bristol, Exeter,
  Liverpool, Plymouth, Manchester, Sheffield, Leeds, Nottingham and Birmingham have real gyms
  listed (`src/lib/gifts/gyms.ts`), other cities get a "gym near you" search.
- **Nobody in a circle gets the same idea.** An idea goes to one Santa per day.
- **Personal.** Ideas use the recipient's climbing style, level, wishlist and what they already
  have (set on the profile page) and the budget.
- **Free AI, with a fallback.** Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`)
  picks from the catalog, writes why each fits, and adds one idea of its own. It's free up to
  10,000 neurons a day (roughly 60 rounds of ideas). If that runs out, the catalog's own ranking
  is used instead.
- **Your own AI.** "Ask your own AI instead" gives a ready prompt (no names) for ChatGPT,
  Claude, Meta AI or any other assistant.

## After the draw

Everything here lives in `src/lib/after-draw.ts` (database), `src/app/after-draw-actions.ts`
(server actions) and `src/components/AfterDraw.tsx` (screens).

- **Anonymous questions.** Under their match, a Santa can ask questions (ready-made ones like
  shoe size, harness size, chalk, what they're projecting, allergies, or their own; up to 10).
  The person answers in their session without ever learning who asked.
- **Wishlist claims.** A wishlist is split into items (one per line, or by commas on a single
  line). A Santa taps **I'll get this** so another Santa of the same person (in another session
  or group) doesn't buy it too. The wishlist's owner never sees claims.
- **Gift status.** Each Santa marks their present *Not yet*, *Bought* or *Handed over*. The
  organizer sees only the counts, never whose.
- **Guess your Santa, then the reveal.** Before the reveal, everyone can guess who their Santa
  is (the person you give to is left out: the draw is one circle, so they're never your
  Santa). The organizer taps **Reveal the Santas**, or the session reveals itself the day
  after. Then everyone in it sees who gave to whom, who guessed right, and can send their Santa
  a thank-you note.
- **Photo wall.** Each session has photos for the people in it and the organizer. Photos are
  shrunk in the browser (about 1280px, JPEG), stored in Postgres and served by
  `/api/photos/[id]` after an access check. A photo that's still too big can be linked as an
  Instagram post or reel instead; public posts show embedded. Up to 40 per session; whoever
  posted a photo, or the organizer, can remove it.
- **Add to calendar.** People in a session get **Google Calendar** and **iPhone / Outlook**
  (an `.ics` from `/api/calendar/[id]`, with an alert the day before).
- **Reminder emails.** Every day at 09:00 UTC a Cloudflare cron trigger (`custom-worker.js`)
  calls `/api/cron/reminders` with `CRON_SECRET`. People in tomorrow's sessions get where and
  when, a map link, a nudge about their present (without naming who it's for) and any
  unanswered questions; organizers hear about sessions still waiting for a draw. A session
  added too late for the day-before email gets a "today" one. Each session is reminded once.

Resetting a draw throws away its questions, claims, guesses and gift statuses with it.

## Who sees what

| | Sees it |
|---|---|
| Who you give to, their wishlist, "About me" and "Already have" | Only you, after the draw |
| Who gives to you | Nobody until the reveal; then everyone in that session |
| Who asked you a question | Nobody, ever (you see the question and answer it) |
| What's claimed from your wishlist | Only your Santas, never you |
| Gift status | Your own Santa view; the organizer sees counts only |
| Names and Instagram handles of people in a session | Everyone who opens the group |
| Session photos | People in that session and the organizer |
| Goat messages | The emails in `ADMIN_EMAILS`, at `/feedback` |

These rules are enforced in the database queries and server actions, not only by what the
pages show.

## Why there's no "Sign in with Instagram"

In December 2024 Meta shut down Instagram sign-in for personal accounts (the Basic Display API). What's left only works for Business and Creator accounts, and until Meta reviews the app, only people added as testers can use it. So everyone enters their Instagram handle when they create an account instead. It is shown to the people on the same days and to their Secret Santa.

## Setup

You need Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the Neon values
npm run db:setup             # creates the tables
npm run dev
```

You need a Neon project with Neon Auth turned on, with email verification at sign-up enabled.
`npm run db:setup` is safe to run again: it only adds what's missing (`db/schema.sql`).

```bash
npm test     # draw, gift ideas, overlaps, wishlist and Instagram link parsing
npm run lint
npm run build
```

## Deploy (Cloudflare Workers)

Live at https://climbing-secret-santa.ddatadriven.workers.dev. The app runs on
Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare).

```bash
npm run preview   # build and run locally in the Workers runtime (port 8787, reads .dev.vars)
npm run deploy    # build and deploy to Cloudflare
```

- Secrets live in Cloudflare, not in the code, set with `npx wrangler secret put <NAME>`:

  | Secret | What for |
  |---|---|
  | `DATABASE_URL` | Neon Postgres |
  | `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` | Neon Auth sign-in |
  | `CRON_SECRET` | Lets the daily cron call `/api/cron/reminders` (any long random string) |
  | `ADMIN_EMAILS` | Who can read the goat inbox at `/feedback` |
  | `RESEND_API_KEY`, `MAIL_FROM`, `FEEDBACK_EMAIL` | Emails through Resend (optional) |

  `scripts/cloudflare-build.mjs` keeps `.env.local` out of the bundle.
- `wrangler.jsonc` points at `custom-worker.js`, which wraps OpenNext's worker and adds the
  daily cron trigger (`0 9 * * *`) for reminder emails.
- For `npm run preview`, copy the values you need into a gitignored `.dev.vars`.
- The live domain must be listed under trusted domains in Neon Auth.
- Cache Components are off in `next.config.ts`, because the adapter can't serve them yet.

## The goat

A Christmas mountain goat walks along the bottom of every page, bleats now and then, and does one of 20 tricks every 30 seconds, going through them all before repeating (rock top-out, a failed V3, a deckchair with a Tenzing and a TREK bar, a hangboard session, a present, a Christmas tree, a carol, a nap, a selfie, a 360 dyno, a hypnotic stare from the corner and more). It never covers the page: only the goat itself takes clicks, and anyone can hide it from the footer. People with reduced motion turned on get a goat that stands still. Some lines are spoken in a deep voice through the browser's built-in speech (only after the visitor has clicked somewhere, as browsers require); the black speaker button in the bottom-right corner mutes it, with a breaking heart and a "You don't wanna hear me anymore?" from the goat. The ♂/♀ button above it switches between the deep male voice and a female one (Karen, the Australian voice, where the device has it), and the bleat, a synthesised "meh-eh-eh", gets higher with the female voice.

Clicking the goat opens a menu to report a bug, send an idea or a message, or ask for their own AI agent to be connected. Messages are saved in the `feedback` table and shown at `/feedback` to the emails in `ADMIN_EMAILS`. If `RESEND_API_KEY` and `FEEDBACK_EMAIL` are set, each message is also emailed to `FEEDBACK_EMAIL` through [Resend](https://resend.com). Without your own domain, Resend only delivers to the address the Resend account was created with.

In development, `?goat=<trick>` (rock, boulder, chair, sprint, dyno, chalk, stare, gift, tree, hangboard, headbutt, nap, selfie, carol, snow, moonwalk, hops, spin, beta, countdown) runs that trick after two seconds.

### Chat with the goat (bring your own Claude key)

In the goat's menu, the **🤖 Your AI** tab lets a visitor chat with Gruff, the goat, through their own Claude API key:

- The key is kept only in that browser (sessionStorage, or localStorage if they tick "Remember on this device") and is sent only to `api.anthropic.com`, straight from the browser (`@anthropic-ai/sdk` with `dangerouslyAllowBrowser`). It never reaches this app's server, and chats aren't stored.
- Model `claude-opus-5-5` at low effort, with server-side refusal fallbacks turned on. The goat's character, topics and safety rules are in `src/lib/goat-persona.ts`.
- Without a key, the same character opens in Claude or ChatGPT with one click, or can be copied for Meta AI and others.

### Emails and password reset

- **Forgot password?** on the sign-in page emails a code (through Neon Auth) and lets people set a new password, then signs them in.
- **"Your Secret Santa match is ready"** goes to everyone in a day when the organizer draws names. It doesn't say who they drew; the link opens the app, where they unwrap it. It's sent through Resend from `MAIL_FROM`. Until a domain is verified in Resend, Resend only delivers to the Resend account's own address; the draw works either way.
- **Link previews**: invite links show the group name, its Santa days and the budget, with the picture in `src/app/opengraph-image.png` (`node scripts/make-og-image.mjs` redraws it).

### Sessions, gyms and maps

- A date can hold several **sessions** (e.g. 11:00 at one gym, 19:00 at another). Each has a gym and a required start and end time; people can join once the time is set.
- **No double-booking:** nobody can join two sessions whose times overlap on the same date (in any group), and the organizer can't move a session's time onto someone's other session.
- **The group's gym is picked once**, on the map, when the group is created (or later in Group details); every new session starts there with its address and pin, so the organizer only sets the time.
- **Picking a gym:** the crew's earlier gyms as quick picks, a free map search (OpenStreetMap's Nominatim, run on the server with the app's name as its usage policy asks), or "Add your own gym" with a name, an address and a pin dropped by tapping the map.
- Every session shows a small map (Leaflet with OpenStreetMap tiles) and an **Open in Google Maps** button.

## Tech stack and layout

- [Next.js](https://nextjs.org) 16 (App Router, server actions), React 19, Tailwind CSS 4
- [Neon](https://neon.tech) Postgres and Neon Auth (email + password, email codes)
- Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare), Workers AI for gift ideas
- Leaflet + OpenStreetMap for maps, Nominatim for gym search, Resend for email
- Vitest for tests

```
db/schema.sql                 tables (npm run db:setup)
custom-worker.js              Cloudflare worker: the app + daily reminder cron
src/app/                      pages, server actions, API routes (photos, calendar, cron)
src/components/               UI; AfterDraw.tsx, SantaCalendar.tsx, GymPicker.tsx, goat/
src/lib/db.ts                 profiles, groups, sessions, draws
src/lib/after-draw.ts         questions, claims, gift status, guesses, reveal, photos, reminders
src/lib/draw.ts               the gift circle
src/lib/gifts/                gift catalog, gyms, ranking and AI suggestions
```

## Security

Found a security or privacy problem? Please don't open a public issue: use the goat's
**🐞 Bug** form on the live site, or contact the repository owner on GitHub privately.

## License

[MIT](LICENSE)
