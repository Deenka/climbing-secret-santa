import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/ActionButton";
import { CopyInviteLink } from "@/components/CopyInviteLink";
import { InstagramLink } from "@/components/InstagramLink";
import { JoinForm } from "@/components/JoinForm";
import { RevealMatch } from "@/components/RevealMatch";
import { card, formatDate, primaryButton, secondaryButton } from "@/components/ui";
import { getUser } from "@/lib/auth/server";
import { fetchExchangeByCode, fetchParticipants, fetchRecipient } from "@/lib/db";
import { MIN_PARTICIPANTS } from "@/lib/draw";

export const metadata: Metadata = { title: "Secret Santa" };

export default function ExchangePage({ params }: PageProps<"/s/[code]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-fill/60" />}>
      <Exchange params={params} />
    </Suspense>
  );
}

async function Exchange({ params }: { params: PageProps<"/s/[code]">["params"] }) {
  const { code } = await params;
  const [user, exchange] = await Promise.all([getUser(), fetchExchangeByCode(code)]);

  if (!exchange) {
    return (
      <div className={card}>
        <h1 className="text-xl font-semibold">Secret Santa not found</h1>
        <p className="mt-1 text-dim">Check the invite link, or ask the organizer for a new one.</p>
      </div>
    );
  }

  const header = (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{exchange.name}</h1>
      <p className="mt-1 text-dim">
        {[exchange.budget && `Budget ${exchange.budget}`, exchange.date && `Gift swap ${formatDate(exchange.date)}`]
          .filter(Boolean)
          .join(" · ") || "Secret Santa"}
      </p>
    </div>
  );

  if (!user) {
    const next = encodeURIComponent(`/s/${code}`);
    return (
      <>
        {header}
        <div className={`${card} mt-6`}>
          <p>You&apos;ve been invited to this Secret Santa. Sign in to say whether you&apos;re in.</p>
          <div className="mt-4 flex flex-wrap gap-3">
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

  const participants = await fetchParticipants(exchange.id);
  const me = participants.find((p) => p.userId === user.id);
  const isOrganizer = exchange.organizerId === user.id;
  const recipient = exchange.drawn && me ? await fetchRecipient(exchange.id, user.id) : undefined;

  return (
    <>
      {header}

      {exchange.drawn && recipient && (
        <div className="mt-6">
          <RevealMatch recipient={recipient} budget={exchange.budget} />
        </div>
      )}
      {exchange.drawn && !me && (
        <p className={`${card} mt-6 text-dim`}>Names have been drawn. You didn&apos;t opt in to this one.</p>
      )}

      {isOrganizer && (
        <section className={`${card} mt-6 border-brand/30`}>
          <h2 className="font-semibold">Organizer tools</h2>
          {!exchange.drawn ? (
            <>
              <p className="mt-1 text-sm text-dim">
                Share this link with your climbing friends. Only people who open it and opt in are matched.
              </p>
              <CopyInviteLink code={exchange.inviteCode} />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <ActionButton
                  action="draw"
                  code={exchange.inviteCode}
                  disabled={participants.length < MIN_PARTICIPANTS}
                  confirmText={`Draw names for the ${participants.length} people in? After that nobody can join or leave unless you reset the draw.`}
                  className={primaryButton}
                >
                  🎲 Draw names
                </ActionButton>
                {participants.length < MIN_PARTICIPANTS && (
                  <span className="text-sm text-muted">
                    Needs at least {MIN_PARTICIPANTS} people ({participants.length} so far).
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-dim">
                Names are drawn and everyone can see their own match. If someone has to drop out, reset the draw,
                let them leave, and draw again. Everyone will get a new match.
              </p>
              <div className="mt-4">
                <ActionButton
                  action="reset"
                  code={exchange.inviteCode}
                  confirmText="Reset the draw? Everyone's current match is thrown away and you'll need to draw again."
                  className={secondaryButton}
                >
                  Reset the draw
                </ActionButton>
              </div>
            </>
          )}
        </section>
      )}

      {(!exchange.drawn || me) && (
        <section className={`${card} mt-6`}>
          <h2 className="font-semibold">{me ? "Your entry" : "Want to take part?"}</h2>
          <p className="mt-1 text-sm text-dim">
            {me
              ? exchange.drawn
                ? "You can still update your wishlist. Your Secret Santa sees the latest version."
                : "You're in. You can change your entry or leave until names are drawn."
              : "Taking part is optional. Add your Instagram handle so your Secret Santa knows who you are."}
          </p>
          <JoinForm code={exchange.inviteCode} me={me} defaultName={user.name} drawn={exchange.drawn} />
          {me && !exchange.drawn && (
            <div className="mt-3 border-t border-line pt-3">
              <ActionButton
                action="leave"
                code={exchange.inviteCode}
                confirmText="Leave this Secret Santa?"
                className="text-sm font-semibold text-danger hover:underline"
              >
                Leave this Secret Santa
              </ActionButton>
            </div>
          )}
        </section>
      )}

      <section className="mt-6">
        <h2 className="font-semibold">
          Who&apos;s in <span className="font-normal text-muted">({participants.length})</span>
        </h2>
        {participants.length === 0 ? (
          <p className="mt-2 text-sm text-dim">Nobody yet.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {participants.map((p) => (
              <li key={p.userId} className="rounded-full border border-line bg-surface px-3 py-1 text-sm">
                {p.name} · <InstagramLink handle={p.instagram} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {isOrganizer && (
        <div className="mt-10 border-t border-line pt-4">
          <ActionButton
            action="delete"
            code={exchange.inviteCode}
            confirmText={`Delete “${exchange.name}” for everyone? This can't be undone.`}
            className="text-sm font-semibold text-danger hover:underline"
          >
            Delete this Secret Santa
          </ActionButton>
        </div>
      )}
    </>
  );
}
