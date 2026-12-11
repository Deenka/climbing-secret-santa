# Climbing Secret Santa

A Secret Santa for a group of climbing friends.

1. Someone starts a Secret Santa and taps the days on a calendar when the crew climbs together. Each of those days is its own Secret Santa.
2. Friends create an account with their email (confirmed with an emailed code) **and** their Instagram handle, then open the invite link and join the days they'll be climbing. Only people who join a day are matched for that day.
3. Once a day has at least 3 people, the organizer draws names for it. Everyone on that day is placed in one random gift circle, so nobody draws themselves and no two people just swap presents.
4. Each person sees only who they're buying for, along with that person's Instagram handle and wishlist. The organizer can't see anyone else's match either.

If someone drops out after a day's draw, the organizer resets that day, the person leaves, and the organizer draws again.

## Why there's no "Sign in with Instagram"

In December 2024 Meta shut down Instagram sign-in for personal accounts (the Basic Display API). What's left only works for Business and Creator accounts, and until Meta reviews the app, only people added as testers can use it. So everyone enters their Instagram handle when they create an account instead. It is shown to the people on the same days and to their Secret Santa.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in the Neon values
npm run db:setup             # creates the tables
npm run dev
```

You need a Neon project with Neon Auth turned on, with email verification at sign-up enabled.

```bash
npm test     # tests for the draw and handle checks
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

- Secrets live in Cloudflare, not in the code: `DATABASE_URL`, `NEON_AUTH_BASE_URL`
  and `NEON_AUTH_COOKIE_SECRET`, set with `npx wrangler secret put <NAME>`.
  `scripts/cloudflare-build.mjs` keeps `.env.local` out of the bundle.
- For `npm run preview`, copy those three values into a gitignored `.dev.vars`.
- The live domain must be listed under trusted domains in Neon Auth.
- Cache Components are off in `next.config.ts`, because the adapter can't serve them yet.
