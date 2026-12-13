import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { card, formatDate, primaryButton } from "@/components/ui";
import { fetchUserExchanges } from "@/lib/db";
import { requireProfile } from "@/lib/profile";

export const metadata: Metadata = { title: "My Secret Santas" };

/** The groups you organize or have joined a day of. The home page stays a clean start. */
export default function MySecretSantasPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-fill/40" />}>
      <MyList />
    </Suspense>
  );
}

async function MyList() {
  const { user } = await requireProfile("/my");
  const exchanges = await fetchUserExchanges(user.id);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-festive text-4xl font-bold text-gift-ink">My Secret Santas</h1>
          <p className="mt-1 text-dim">The groups you organize, and the ones you&apos;ve joined a day of.</p>
        </div>
        <Link href="/new" className={primaryButton}>
          Start a Secret Santa
        </Link>
      </div>

      {exchanges.length === 0 ? (
        <p className={`${card} mt-6 text-dim`}>
          Nothing here yet. Start one for your crew, or open the invite link a friend sent you. 🎄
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
