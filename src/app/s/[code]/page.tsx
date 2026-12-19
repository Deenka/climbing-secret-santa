import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { CopyInviteLink } from "@/components/CopyInviteLink";
import { SantaCalendar, type DayView } from "@/components/SantaCalendar";
import { card, formatBudget, formatDate, formatTimes, primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { GroupDetailsForm } from "@/components/GroupDetailsForm";
import { fetchDayIdeaIndex, fetchDays, fetchExchangeByCode, fetchGroupGyms, fetchMyIdeas, fetchMySessions, fetchRecipient } from "@/lib/db";
import { buildOwnAiPrompt } from "@/lib/gifts/recommend";
import {
  fetchClaimsForGiver,
  fetchGiftCounts,
  fetchGiftStatus,
  fetchMyGuess,
  fetchPhotos,
  fetchQuestionsAsked,
  fetchQuestionsForMe,
  fetchReveal,
} from "@/lib/after-draw";
import { requireProfile } from "@/lib/profile";

/** The invite link's preview in WhatsApp, Instagram and others: the group, its days and the budget. */
export async function generateMetadata({ params }: PageProps<"/s/[code]">): Promise<Metadata> {
  const { code } = await params;
  const exchange = await fetchExchangeByCode(code);
  if (!exchange) return { title: "Secret Santa not found · Climbing Secret Santa" };
  const days = await fetchDays(exchange.id);
  // "Fri 26 Dec at The Castle 18:00"
  const dates = days.map((day) =>
    [formatDate(day.date, true), day.gym && `at ${day.gym}`, day.startTime].filter(Boolean).join(" "),
  );
  const details = [
    dates.length > 0 && `${dates.length === 1 ? "Santa day" : `${dates.length} Santa days`}: ${dates.slice(0, 4).join(", ")}${dates.length > 4 ? "…" : ""}`,
    exchange.budget && `Budget ${formatBudget(exchange.budget)}`,
    exchange.city && exchange.city,
  ].filter(Boolean);
  const title = `🎁 ${exchange.name} · Climbing Secret Santa`;
  const description = `You're invited to a climbing Secret Santa!${details.length ? ` ${details.join(" · ")}.` : ""} Pick the days you climb and get your match.`;
  // Setting openGraph here replaces the site-wide one, so the picture is named again.
  const images = [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Climbing Secret Santa invite" }];
  return {
    title,
    description,
    openGraph: { type: "website", siteName: "Climbing Secret Santa", title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default function ExchangePage({ params }: PageProps<"/s/[code]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-fill/40" />}>
      <Exchange params={params} />
    </Suspense>
  );
}

/** Today's date as YYYY-MM-DD in the server's time zone. */
function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

async function Exchange({ params }: { params: PageProps<"/s/[code]">["params"] }) {
  const { code } = await params;
  const exchange = await fetchExchangeByCode(code);

  if (!exchange) {
    return (
      <div className={card}>
        <h1 className="font-festive text-3xl font-bold">Secret Santa not found</h1>
        <p className="mt-1 text-dim">Check the invite link, or ask the organizer for a new one.</p>
        <Link href="/" className={`${secondaryButton} mt-4 inline-block`}>
          Go to the home page
        </Link>
      </div>
    );
  }

  const header = (
    <div className="mb-6 text-center">
      <h1 className="font-festive text-5xl font-bold text-gift-ink drop-shadow-[0_0_18px_rgba(255,209,102,0.35)]">
        {exchange.name}
      </h1>
      <p className="mt-2 text-dim">
        {exchange.budget ? `Budget ${formatBudget(exchange.budget)} · ` : ""}
        {exchange.gym || exchange.city ? `📍 ${[exchange.gym, exchange.city].filter(Boolean).join(", ")} · ` : ""}Pick the days you&apos;re climbing and join the draw
      </p>
    </div>
  );

  if (!(await getUser())) {
    const next = encodeURIComponent(`/s/${code}`);
    return (
      <>
        {header}
        <div className={`${card} mx-auto max-w-lg text-center`}>
          <p className="text-lg">🎄 You&apos;ve been invited to this Secret Santa!</p>
          <p className="mt-1 text-dim">Create an account with your email and Instagram handle to join.</p>
          <UpcomingDays exchangeId={exchange.id} />
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href={`/auth/sign-up?next=${next}`} className={primaryButton}>
              Create an account
            </Link>
            <Link href={`/auth/sign-in?next=${next}`} className={secondaryButton}>
              Sign in
            </Link>
          </div>
        </div>
      </>
    );
  }

  const { user } = await requireProfile(`/s/${code}`);
  const isOrganizer = exchange.organizerId === user.id;
  const [days, groupGyms, mySessions] = await Promise.all([
    fetchDays(exchange.id),
    isOrganizer ? fetchGroupGyms(exchange.id) : [],
    fetchMySessions(user.id),
  ]);
  const views: DayView[] = await Promise.all(
    days.map(async (plain): Promise<DayView> => {
      const joined = plain.participants.some((p) => p.userId === user.id);
      // Photos for people in the session and the organizer; the rest only after the draw.
      const [photos, giftCounts, reveal] = await Promise.all([
        joined || isOrganizer ? fetchPhotos(plain.id) : undefined,
        isOrganizer && plain.drawn ? fetchGiftCounts(plain.id) : undefined,
        plain.revealed && (joined || isOrganizer) ? fetchReveal(plain.id) : undefined,
      ]);
      const day: DayView = { ...plain, photos, giftCounts, reveal };
      if (!day.drawn || !joined) return day;
      const [recipient, ideas, index, claims, questionsAsked, questionsForMe, giftStatus, myGuess] = await Promise.all([
        fetchRecipient(day.id, user.id),
        fetchMyIdeas(day.id, user.id),
        fetchDayIdeaIndex(day.id, user.id),
        fetchClaimsForGiver(day.id, user.id),
        fetchQuestionsAsked(day.id, user.id),
        fetchQuestionsForMe(day.id, user.id),
        fetchGiftStatus(day.id, user.id),
        fetchMyGuess(day.id, user.id),
      ]);
      Object.assign(day, { claims, questionsAsked, questionsForMe, giftStatus, myGuess });
      if (!recipient) return day;
      const ownAiPrompt = buildOwnAiPrompt(
        {
          recipient,
          budget: exchange.budget,
          city: exchange.city,
          takenKeys: new Set(index.map((idea) => idea.key)),
        },
        index.filter((idea) => !idea.mine).map((idea) => idea.title),
      );
      return { ...day, recipient, ideas, ownAiPrompt };
    }),
  );

  return (
    <>
      {header}

      {isOrganizer && (
        <section className={`${card} mb-6`}>
          <h2 className="font-semibold">Invite your crew</h2>
          <p className="mt-1 text-sm text-dim">
            Share this link in the group chat. Friends pick the days they&apos;re climbing; only people who join a day
            are matched for it.
          </p>
          <CopyInviteLink code={exchange.inviteCode} />
          <GroupDetailsForm
            code={exchange.inviteCode}
            name={exchange.name}
            budget={exchange.budget}
            city={exchange.city}
            gym={{ gym: exchange.gym, address: exchange.gymAddress, lat: exchange.gymLat, lng: exchange.gymLng }}
            knownGyms={groupGyms}
          />
        </section>
      )}

      <SantaCalendar
        code={exchange.inviteCode}
        groupName={exchange.name}
        days={views}
        meId={user.id}
        isOrganizer={isOrganizer}
        budget={exchange.budget}
        today={todayKey()}
        knownGyms={groupGyms}
        city={exchange.city}
        mySessions={mySessions}
      />

      <p className="mt-6 text-center text-sm text-dim">
        Your Secret Santa sees your wishlist.{" "}
        <Link href="/profile" className="font-semibold text-gift-ink hover:underline">
          Edit your wishlist
        </Link>
      </p>

      {isOrganizer && (
        <div className="mt-10 border-t border-line pt-4 text-center">
          <ActionButton
            action="deleteExchange"
            target={exchange.inviteCode}
            confirmText={`Delete “${exchange.name}” and all its days for everyone? This can't be undone.`}
            className="text-sm font-semibold text-danger hover:underline"
          >
            Delete this Secret Santa
          </ActionButton>
        </div>
      )}
    </>
  );
}

/** The upcoming Santa days with gym and time, so people see what they're joining before signing up. */
async function UpcomingDays({ exchangeId }: { exchangeId: string }) {
  const today = todayKey();
  const days = (await fetchDays(exchangeId)).filter((day) => day.date >= today);
  if (days.length === 0) return null;
  return (
    <ul className="mt-4 space-y-1.5 text-left text-sm">
      {days.slice(0, 6).map((day) => (
        <li key={day.id} className="rounded-lg bg-fill/50 px-3 py-2">
          <span className="font-semibold">{formatDate(day.date, true)}</span>
          {day.gym && <span> · 📍 {day.gym}</span>}
          {(day.startTime || day.endTime) && <span> · 🕖 {formatTimes(day.startTime, day.endTime)}</span>}
          <span className="text-muted"> · {day.drawn ? "names drawn" : `${day.participants.length} in`}</span>
        </li>
      ))}
    </ul>
  );
}
