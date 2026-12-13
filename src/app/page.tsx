import Link from "next/link";
import { Suspense } from "react";
import { primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";

/**
 * The home page is a clean start for everyone: what it is, a button to start
 * a Secret Santa, and an example. Your own groups live on /my.
 */
export default function Home() {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="py-6 text-center">
        <p className="text-6xl" aria-hidden>
          🎄🧗🎁
        </p>
        <h1 className="font-festive mt-4 text-5xl font-bold text-gift-ink drop-shadow-[0_0_18px_rgba(255,209,102,0.35)]">
          Secret Santa for your climbing crew
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-dim">
          Pick the days you climb together, at the gym and time that suit you. Friends join the days they&apos;ll be
          there, each day gets its own random draw, and everyone sees only who they&apos;re buying for.
        </p>
        <Suspense fallback={<div className="mt-7 h-11" />}>
          <StartButtons />
        </Suspense>
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {[
          ["1", "Start a group", "Name your crew and set a budget."],
          ["2", "Light up the days", "Tap dates on the calendar, then pick the gym and time for each."],
          ["3", "Share and draw", "Post the invite link. When 3+ people join a day, draw names."],
        ].map(([n, title, text]) => (
          <li key={n} className="frost rounded-2xl p-4">
            <span className="font-festive text-3xl font-bold text-gift-ink">{n}</span>
            <p className="mt-1 font-semibold">{title}</p>
            <p className="mt-1 text-sm text-dim">{text}</p>
          </li>
        ))}
      </ol>

      <Example />
    </div>
  );
}

async function StartButtons() {
  const user = await getUser();
  return (
    <div className="mt-7 flex flex-wrap justify-center gap-3">
      <Link href={user ? "/new" : "/auth/sign-up?next=/new"} className={primaryButton}>
        🎁 Start a Secret Santa
      </Link>
      {user ? (
        <Link href="/my" className={secondaryButton}>
          My Secret Santas
        </Link>
      ) : (
        <Link href="/auth/sign-in" className={secondaryButton}>
          Sign in
        </Link>
      )}
    </div>
  );
}

/** A made-up group showing what a Secret Santa looks like. Nothing in it is clickable. */
function Example() {
  const days = [
    { date: "Sat 19 Dec", gym: "The Castle Climbing Centre", time: "18:00–21:00", status: "4 in · names drawn 🎁" },
    { date: "Wed 23 Dec", gym: "VauxWall East", time: "19:00–22:00", status: "2 in · needs 1 more" },
  ];
  return (
    <section className="mt-10" aria-label="Example Secret Santa">
      <p className="text-center text-xs font-semibold tracking-wide text-muted uppercase">
        Example · not a real group
      </p>
      <div className="frost mt-2 rounded-2xl p-5" aria-hidden>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-festive text-3xl font-bold text-gift-ink">Crag crew Christmas</h2>
          <span className="text-sm text-dim">Budget £20 · London</span>
        </div>
        <ul className="mt-4 space-y-2">
          {days.map((day) => (
            <li key={day.date} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-fill/50 px-4 py-3 text-sm">
              <span className="santa-day rounded-lg px-2 py-0.5 font-semibold">{day.date}</span>
              <span>📍 {day.gym}</span>
              <span>🕖 {day.time}</span>
              <span className="ml-auto text-dim">{day.status}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-xl border border-gift/40 bg-gift-soft/30 p-4 text-center">
          <p className="text-sm text-dim">Sat 19 Dec · you&apos;re buying for…</p>
          <p className="mt-1 text-lg font-semibold">🎁 Tap to unwrap</p>
        </div>
      </div>
    </section>
  );
}
