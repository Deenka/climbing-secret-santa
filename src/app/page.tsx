import Link from "next/link";
import { Suspense } from "react";
import { card, formatDate, primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { fetchUserExchanges } from "@/lib/db";
import { requireProfile } from "@/lib/profile";

export default function Home() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-fill/40" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  if (!(await getUser())) return <Welcome />;
  const { user } = await requireProfile("/");
  const exchanges = await fetchUserExchanges(user.id);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-festive text-4xl font-bold text-gift-ink">Your Secret Santas</h1>
          <p className="mt-1 text-dim">Start one for your crew, or open the invite link a friend sent you.</p>
        </div>
        <Link href="/new" className={primaryButton}>
          Start a Secret Santa
        </Link>
      </div>

      {exchanges.length === 0 ? (
        <p className={`${card} mt-6 text-dim`}>
          Nothing here yet. Start one, pick your climbing days, then share the invite link in your group chat. 🎄
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {exchanges.map((exchange) => (
            <li key={exchange.id}>
              <Link href={`/s/${exchange.inviteCode}`} className={`${card} block transition hover:border-gift/50`}>
                <span className="text-lg font-semibold">{exchange.name}</span>
                <p className="mt-1 text-sm text-dim">
                  {exchange.dayCount} Santa {exchange.dayCount === 1 ? "day" : "days"}
                  {exchange.nextDay && ` · next ${formatDate(exchange.nextDay, true)}`}
                  {` · you're in for ${exchange.myDays}`}
                  {exchange.organizerId === user.id && " · you organize it"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Welcome() {
  return (
    <div className="mx-auto max-w-xl py-6 text-center">
      <p className="text-6xl" aria-hidden>
        🎄🧗🎁
      </p>
      <h1 className="font-festive mt-4 text-5xl font-bold text-gift-ink drop-shadow-[0_0_18px_rgba(255,209,102,0.35)]">
        Secret Santa for your climbing crew
      </h1>
      <p className="mt-4 text-dim">
        The organizer lights up the days you&apos;re climbing together. Friends join the days they&apos;ll be there, and
        each day gets its own random draw. Everyone sees only who they&apos;re buying for.
      </p>
      <div className="mt-7 flex justify-center gap-3">
        <Link href="/auth/sign-up" className={primaryButton}>
          Create an account
        </Link>
        <Link href="/auth/sign-in" className={secondaryButton}>
          Sign in
        </Link>
      </div>
    </div>
  );
}
