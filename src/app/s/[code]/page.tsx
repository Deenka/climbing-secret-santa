import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { CopyInviteLink } from "@/components/CopyInviteLink";
import { SantaCalendar, type DayView } from "@/components/SantaCalendar";
import { card, formatBudget, formatDate, primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { CityForm } from "@/components/CityForm";
import { fetchDayIdeaIndex, fetchDays, fetchExchangeByCode, fetchMyIdeas, fetchRecipient } from "@/lib/db";
import { buildOwnAiPrompt } from "@/lib/gifts/recommend";
import { requireProfile } from "@/lib/profile";

/** The invite link's preview in WhatsApp, Instagram and others: the group, its days and the budget. */
export async function generateMetadata({ params }: PageProps<"/s/[code]">): Promise<Metadata> {
  const { code } = await params;
  const exchange = await fetchExchangeByCode(code);
  if (!exchange) return { title: "Secret Santa not found · Climbing Secret Santa" };
  const days = await fetchDays(exchange.id);
  const dates = days.map((day) => formatDate(day.date, true));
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
        {exchange.city ? `📍 ${exchange.city} · ` : ""}Pick the days you&apos;re climbing and join the draw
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
  const days = await fetchDays(exchange.id);
  const views: DayView[] = await Promise.all(
    days.map(async (day): Promise<DayView> => {
      if (!day.drawn || !day.participants.some((p) => p.userId === user.id)) return day;
      const [recipient, ideas, index] = await Promise.all([
        fetchRecipient(day.id, user.id),
        fetchMyIdeas(day.id, user.id),
        fetchDayIdeaIndex(day.id, user.id),
      ]);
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
          <CityForm code={exchange.inviteCode} city={exchange.city} />
        </section>
      )}

      <SantaCalendar
        code={exchange.inviteCode}
        days={views}
        meId={user.id}
        isOrganizer={isOrganizer}
        budget={exchange.budget}
        today={todayKey()}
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
