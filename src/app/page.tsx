import Link from "next/link";
import { Suspense } from "react";
import { card, formatDate, primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { fetchUserExchanges } from "@/lib/db";

export default function Home() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-fill/60" />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const user = await getUser();
  if (!user) return <Welcome />;

  const exchanges = await fetchUserExchanges(user.id);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your Secret Santas</h1>
          <p className="mt-1 text-dim">Start one for your crew, or open the invite link a friend sent you.</p>
        </div>
        <Link href="/new" className={primaryButton}>
          Start a Secret Santa
        </Link>
      </div>

      {exchanges.length === 0 ? (
        <p className={`${card} mt-6 text-dim`}>
          Nothing here yet. Start one, then share its invite link in your climbing group chat.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {exchanges.map((exchange) => (
            <li key={exchange.id}>
              <Link href={`/s/${exchange.inviteCode}`} className={`${card} block hover:border-line-strong`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{exchange.name}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      exchange.drawn ? "bg-gift-soft text-gift-ink" : "bg-brand-soft text-brand-ink"
                    }`}
                  >
                    {exchange.drawn ? "Names drawn" : "Open to join"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-dim">
                  {exchange.participantCount} {exchange.participantCount === 1 ? "person" : "people"} in
                  {exchange.organizerId === user.id && " · you organize it"}
                  {!exchange.joined && " · you're not taking part"}
                  {exchange.date && ` · ${formatDate(exchange.date)}`}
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
      <p className="text-5xl" aria-hidden>
        🎁🧗
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Secret Santa for your climbing crew</h1>
      <p className="mt-3 text-dim">
        Share one invite link. Friends who want in add their Instagram handle and a wishlist. When everyone&apos;s
        ready, names are drawn at random and each person sees only who they&apos;re buying for.
      </p>
      <div className="mt-6 flex justify-center gap-3">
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
