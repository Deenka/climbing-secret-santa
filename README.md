# Climbing Secret Santa

A Secret Santa for a group of climbing friends.

1. Someone starts a Secret Santa and shares its invite link.
2. Friends sign in (email and password, confirmed with an emailed code), then opt in with their Instagram handle and a wishlist. Only people who tick "I want to take part" are matched.
3. The organizer draws names once at least 3 people are in. Everyone is placed in one random gift circle, so nobody draws themselves and no two people just swap presents.
4. Each person sees only who they're buying for. The organizer can't see anyone else's match either.

If someone drops out after the draw, the organizer resets the draw, that person leaves, and the organizer draws again.

## Why there's no "Sign in with Instagram"

In December 2024 Meta shut down Instagram sign-in for personal accounts (the Basic Display API). What's left only works for Business and Creator accounts, and until Meta reviews the app, only people added as testers can use it. So each person enters their Instagram handle instead. It is shown to the group and to their Secret Santa.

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
