"use client";

import { useMemo, useState, useTransition } from "react";
import { addDayAction } from "@/app/actions";
import { ActionButton } from "@/components/ActionButton";
import { DayDetailsForm } from "@/components/DayDetailsForm";
import { GymMap } from "@/components/GymMap";
import { GiftIdeas } from "@/components/GiftIdeas";
import { InstagramLink } from "@/components/InstagramLink";
import { RevealMatch } from "@/components/RevealMatch";
import {
  AddToCalendar,
  AskSanta,
  GiftStatusPicker,
  GuessSanta,
  OrganizerAfterDraw,
  PhotoWall,
  QuestionsForMe,
  RevealResults,
  WishlistClaims,
} from "@/components/AfterDraw";
import type { GiftStatus, Photo, Question, RevealPair } from "@/lib/after-draw";
import { errorBox, formatBudget, formatDate, formatTimes, formatWhereWhen, googleMapsUrl, primaryButton, secondaryButton, sessionsOverlap } from "@/components/ui";
import type { KnownGym, MySession, Profile, SantaDay, StoredIdea } from "@/lib/db";
import { MIN_PARTICIPANTS } from "@/lib/rules";

export interface DayView extends SantaDay {
  /** Who the viewer buys for on this day, once names are drawn and if they joined. */
  recipient?: Profile;
  /** Gift ideas suggested to the viewer for this day's match. */
  ideas?: StoredIdea[];
  /** A prompt the viewer can paste into their own AI assistant. */
  ownAiPrompt?: string;
  /** Claims on the match's wishlist (the viewer's own, or another Santa's). */
  claims?: { key: string; mine: boolean }[];
  /** Questions the viewer asked their match. */
  questionsAsked?: Question[];
  /** Questions the viewer's Santa asked them (never who asked). */
  questionsForMe?: Question[];
  giftStatus?: GiftStatus;
  /** Who the viewer thinks their Santa is. */
  myGuess?: string | null;
  /** Who gave to whom, once revealed. */
  reveal?: RevealPair[];
  /** Organizer only: how many presents are ready. */
  giftCounts?: { none: number; bought: number; given: number };
  /** For people in the session and the organizer. */
  photos?: Photo[];
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const pad = (n: number) => String(n).padStart(2, "0");
const toKey = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

/**
 * The month calendar of Secret Santa days, with the chosen day's details
 * underneath. The organizer adds a day by tapping a date.
 */
export function SantaCalendar({
  code,
  days,
  meId,
  isOrganizer,
  budget,
  today,
  groupName,
  knownGyms,
  city,
  mySessions,
}: {
  /** Every upcoming session the viewer is in, in any group, to spot clashes. */
  mySessions: MySession[];
  groupName: string;
  /** Gyms the crew used before, for the organizer's quick picks. */
  knownGyms: KnownGym[];
  city: string;
  code: string;
  days: DayView[];
  meId: string;
  isOrganizer: boolean;
  budget: string;
  today: string;
}) {
  // A date can hold several sessions (e.g. morning at one gym, evening at another).
  const byDate = useMemo(() => {
    const map = new Map<string, DayView[]>();
    for (const day of days) map.set(day.date, [...(map.get(day.date) ?? []), day]);
    return map;
  }, [days]);
  const firstUpcoming = days.find((day) => day.date >= today) ?? days.at(-1);

  const [selected, setSelected] = useState<string>(firstUpcoming?.date ?? today);
  const [selectedId, setSelectedId] = useState<string | null>(firstUpcoming?.id ?? null);
  const [month, setMonth] = useState(() => {
    const [y, m] = (firstUpcoming?.date ?? today).split("-").map(Number);
    return { year: y, month: m - 1 };
  });
  const [adding, startAdding] = useTransition();
  const [addError, setAddError] = useState<string | null>(null);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(month.year, month.month, 1));
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const count = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate();
    return [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: count }, (_, i) => toKey(month.year, month.month, i + 1)),
    ];
  }, [month]);

  const monthLabel = new Date(Date.UTC(month.year, month.month, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  function shiftMonth(delta: number) {
    setMonth(({ year, month: m }) => {
      const d = new Date(Date.UTC(year, m + delta, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });
  }

  function showDay(day: DayView) {
    setSelected(day.date);
    setSelectedId(day.id);
    const [y, m] = day.date.split("-").map(Number);
    setMonth({ year: y, month: m - 1 });
  }

  function addSession(date: string) {
    setAddError(null);
    startAdding(async () => {
      const result = await addDayAction(code, date);
      if ("error" in result) setAddError(result.error);
      else setSelectedId(result.dayId);
    });
  }

  function onDateClick(date: string) {
    setAddError(null);
    setSelected(date);
    const sessions = byDate.get(date);
    if (sessions) {
      setSelectedId(sessions[0].id);
      return;
    }
    setSelectedId(null);
    if (isOrganizer && date >= today) addSession(date);
  }

  const sessionsOnDate = byDate.get(selected) ?? [];
  const selectedDay = sessionsOnDate.find((day) => day.id === selectedId) ?? sessionsOnDate[0];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="frost rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => shiftMonth(-1)} className="nav-btn" aria-label="Previous month">
            ‹
          </button>
          <h2 className="font-festive text-2xl font-bold">{monthLabel}</h2>
          <button type="button" onClick={() => shiftMonth(1)} className="nav-btn" aria-label="Next month">
            ›
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <div key={`blank-${i}`} />;
            const sessions = byDate.get(date);
            const day = sessions?.[0];
            const past = date < today;
            const joined = sessions?.some((s) => s.participants.some((p) => p.userId === meId));
            const people = sessions?.reduce((sum, s) => sum + s.participants.length, 0) ?? 0;
            const allDrawn = sessions?.every((s) => s.drawn);
            const canAdd = isOrganizer && !day && !past;
            const clickable = Boolean(day) || canAdd;
            const isSelected = date === selected;
            return (
              <button
                key={date}
                type="button"
                disabled={!clickable}
                onClick={() => onDateClick(date)}
                aria-pressed={isSelected}
                aria-label={`${formatDate(date)}${sessions ? `, ${sessions.length === 1 ? "Secret Santa session" : `${sessions.length} Secret Santa sessions`}, ${people} in` : canAdd ? ", add as a Secret Santa day" : ""}`}
                className={[
                  "group relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition",
                  day ? "santa-day font-semibold" : "",
                  isSelected ? "selected-day" : "",
                  !day && canAdd ? "hover:bg-fill" : "",
                  !clickable ? (past ? "text-faint" : "text-dim") : "",
                  date === today ? "underline decoration-gift decoration-2 underline-offset-4" : "",
                ].join(" ")}
              >
                <span>{Number(date.slice(8))}</span>
                {day && (
                  <span className="mt-0.5 text-[10px] leading-none font-medium opacity-90">
                    {allDrawn ? "🎁" : `${people}🧗`}
                  </span>
                )}
                {sessions && sessions.length > 1 && (
                  <span className="absolute top-1 left-1 rounded-full bg-gift px-1 text-[9px] leading-tight font-bold text-[#050d24]" aria-hidden>
                    ×{sessions.length}
                  </span>
                )}
                {joined && <span className="absolute top-1 right-1 text-[10px]" aria-hidden>⭐</span>}
                {canAdd && <span className="absolute text-lg text-gift opacity-0 group-hover:opacity-100" aria-hidden>+</span>}
              </button>
            );
          })}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <li><span className="legend-dot" /> Secret Santa day</li>
          <li>⭐ you&apos;re in</li>
          <li>🧗 people in</li>
          <li>🎁 names drawn</li>
        </ul>
        {isOrganizer && (
          <p className="mt-3 text-sm text-dim">
            {adding ? "Adding…" : "Tap any date to make it a Secret Santa day, then set the gym and time."}
          </p>
        )}
        {addError && <p role="alert" className={`${errorBox} mt-3`}>{addError}</p>}

        {days.length > 0 && (
          <div className="mt-4 border-t border-line pt-3">
            <p className="text-xs font-medium tracking-wide text-muted uppercase">All Santa sessions</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {days.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => showDay(day)}
                  className={`rounded-full border px-3 py-1 text-xs ${
                    day.id === selectedDay?.id ? "border-brand bg-brand text-white" : "border-line-strong hover:bg-fill"
                  } ${day.date < today ? "opacity-60" : ""}`}
                >
                  {formatDate(day.date, true)}
                  {day.startTime && <span> {day.startTime}</span>}
                  {day.gym && <span className="opacity-80"> · {day.gym.length > 18 ? `${day.gym.slice(0, 17)}…` : day.gym}</span>}
                  {" · "}
                  {day.drawn ? "🎁" : `${day.participants.length}🧗`}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section>
        {sessionsOnDate.length > 0 && (sessionsOnDate.length > 1 || isOrganizer) && (
          <div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label={`Sessions on ${formatDate(selected)}`}>
            {sessionsOnDate.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={s.id === selectedDay?.id}
                onClick={() => setSelectedId(s.id)}
                className={`rounded-full border px-3 py-1 text-sm ${
                  s.id === selectedDay?.id ? "border-brand bg-brand text-white" : "border-line-strong hover:bg-fill"
                }`}
              >
                {[formatTimes(s.startTime, s.endTime) || "Time not set", s.gym].filter(Boolean).join(" · ")}
              </button>
            ))}
            {isOrganizer && selected >= today && (
              <button
                type="button"
                onClick={() => addSession(selected)}
                disabled={adding}
                className="rounded-full border border-dashed border-gift px-3 py-1 text-sm text-gift-ink hover:bg-fill"
              >
                + Another session this day
              </button>
            )}
          </div>
        )}
        {selectedDay ? (
          <DayPanel
            day={selectedDay}
            meId={meId}
            isOrganizer={isOrganizer}
            budget={budget}
            code={code}
            groupName={groupName}
            knownGyms={knownGyms}
            city={city}
            mySessions={mySessions}
          />
        ) : (
          <div className="frost rounded-2xl p-5 text-dim">
            {days.length === 0
              ? isOrganizer
                ? "No Secret Santa days yet. Tap the dates your crew will be climbing together."
                : "The organizer hasn't picked any days yet. Check back soon!"
              : "Pick a lit-up day in the calendar to see who's in."}
          </div>
        )}
      </section>
    </div>
  );
}

function DayPanel({
  day,
  meId,
  isOrganizer,
  budget,
  code,
  groupName,
  knownGyms,
  city,
  mySessions,
}: {
  mySessions: MySession[];
  day: DayView;
  meId: string;
  isOrganizer: boolean;
  budget: string;
  code: string;
  groupName: string;
  knownGyms: KnownGym[];
  city: string;
}) {
  const times = formatTimes(day.startTime, day.endTime);
  const count = day.participants.length;
  const joined = day.participants.some((p) => p.userId === meId);
  const missing = Math.max(0, MIN_PARTICIPANTS - count);
  // Sessions the viewer is already in at the same time, here or in another group.
  const clashes = joined || day.drawn ? [] : mySessions.filter((s) => s.dayId !== day.id && sessionsOverlap(s, day));

  return (
    <div className="frost rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-festive text-3xl font-bold">{formatDate(day.date)}</h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            day.drawn ? "bg-gift-soft text-gift-ink" : missing ? "bg-fill text-dim" : "bg-pine-soft text-pine-ink"
          }`}
        >
          {day.drawn ? "Names drawn" : missing ? `Needs ${missing} more` : "Enough people to draw"}
        </span>
      </div>

      {(day.gym || times) && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-base">
          {day.gym && <span>📍 <span className="font-semibold">{day.gym}</span></span>}
          {times && <span>🕖 <span className="font-semibold">{times}</span></span>}
        </p>
      )}
      {day.address && <p className="mt-1 text-sm text-dim">{day.address}</p>}
      {day.gym && (
        <div className="mt-3">
          {day.lat !== null && day.lng !== null && <GymMap lat={day.lat} lng={day.lng} label={day.gym} className="h-40" />}
          <a
            href={googleMapsUrl(day, city)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-sm font-semibold hover:bg-fill"
          >
            🗺️ Open in Google Maps
          </a>
        </div>
      )}
      {!day.gym && !times && !isOrganizer && (
        <p className="mt-2 text-sm text-muted">The organizer hasn&apos;t set the gym and time yet.</p>
      )}
      {isOrganizer && (
        <div className="mt-3">
          <DayDetailsForm
            key={`${day.id}-${day.gym}-${day.startTime}-${day.endTime}-${day.lat}`}
            day={day}
            knownGyms={knownGyms}
            city={city}
            meIn={joined}
          />
        </div>
      )}

      {joined && (
        <AddToCalendar
          dayId={day.id}
          date={day.date}
          startTime={day.startTime}
          endTime={day.endTime}
          title={`🎁 Secret Santa: ${groupName}`}
          place={[day.gym, day.address].filter(Boolean).join(", ")}
          details={`Climbing Secret Santa${budget ? `, budget ${formatBudget(budget)}` : ""}. Don't forget the present!`}
        />
      )}

      {day.drawn && day.recipient && (
        <div className="mt-4">
          <RevealMatch
            recipient={day.recipient}
            budget={budget}
            wishlist={<WishlistClaims dayId={day.id} wishlist={day.recipient.wishlist} claims={day.claims ?? []} />}
          >
            <GiftStatusPicker dayId={day.id} status={day.giftStatus ?? ""} />
            <AskSanta dayId={day.id} name={day.recipient.name} questions={day.questionsAsked ?? []} />
            <GiftIdeas dayId={day.id} ideas={day.ideas ?? []} ownAiPrompt={day.ownAiPrompt ?? ""} />
          </RevealMatch>
        </div>
      )}
      {day.drawn && joined && <QuestionsForMe questions={day.questionsForMe ?? []} />}
      {day.drawn && joined && !day.revealed && (
        <GuessSanta
          dayId={day.id}
          // The draw is one big circle, so the person you give to is never your Santa.
          options={day.participants
            .filter((p) => p.userId !== meId && p.userId !== day.recipient?.userId)
            .map((p) => ({ userId: p.userId, name: p.name }))}
          guess={day.myGuess ?? null}
        />
      )}
      {day.reveal && <RevealResults dayId={day.id} pairs={day.reveal} meId={meId} />}

      {!day.drawn &&
        (joined ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="font-semibold text-pine-ink">⭐ You&apos;re in for this day</span>
            <ActionButton
              action="leave"
              target={day.id}
              confirmText="Leave this day's Secret Santa?"
              className="text-sm font-semibold text-danger hover:underline"
            >
              Leave
            </ActionButton>
          </div>
        ) : (
          <div className="mt-4">
            {clashes.length > 0 ? (
              <div className="rounded-xl border border-gift/50 bg-gift-soft/30 p-3 text-sm">
                <p>
                  ⏰ You&apos;re already in{" "}
                  {clashes.map((c, i) => (
                    <span key={c.dayId}>
                      {i > 0 && " and "}
                      <a href={`/s/${c.inviteCode}`} className="font-semibold underline">
                        {c.groupName}
                      </a>
                      {" "}({[c.gym, formatTimes(c.startTime, c.endTime) || "all day"].filter(Boolean).join(", ")})
                    </span>
                  ))}{" "}
                  at the same time. You can only be in one session at a time.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {clashes.every((c) => !c.drawn) && day.startTime && day.endTime ? (
                    <ActionButton
                      action="switch"
                      target={`${clashes.map((c) => c.dayId).join("+")},${day.id}`}
                      className={primaryButton}
                    >
                      {clashes.length > 1 ? "Leave those and join this one 🎁" : "Switch to this session 🎁"}
                    </ActionButton>
                  ) : (
                    <p className="text-muted">
                      {day.startTime && day.endTime
                        ? "Names are already drawn there, so you can't switch."
                        : "You can join once the organizer sets the time."}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <>
                <ActionButton
                  action="join"
                  target={day.id}
                  disabled={!day.startTime || !day.endTime}
                  className={primaryButton}
                >
                  I&apos;m climbing this day 🎁
                </ActionButton>
                {(!day.startTime || !day.endTime) && (
                  <p className="mt-2 text-sm text-muted">You can join once the organizer sets the time.</p>
                )}
              </>
            )}
          </div>
        ))}
      {day.drawn && !joined && (
        <p className="mt-4 text-sm text-dim">Names were drawn for this day. You didn&apos;t join it.</p>
      )}

      <h3 className="mt-5 text-sm font-semibold">
        Who&apos;s in <span className="font-normal text-muted">({count})</span>
      </h3>
      {count === 0 ? (
        <p className="mt-1 text-sm text-dim">Nobody yet. Be the first!</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {day.participants.map((p) => (
            <li key={p.userId} className="rounded-full border border-line-strong bg-fill/60 px-3 py-1 text-sm">
              {p.name} · <InstagramLink handle={p.instagram} />
            </li>
          ))}
        </ul>
      )}

      {day.photos && <PhotoWall dayId={day.id} photos={day.photos} meId={meId} isOrganizer={isOrganizer} />}

      {isOrganizer && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-xs font-medium tracking-wide text-muted uppercase">Organizer</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {day.drawn && <TellGroupButton day={day} code={code} groupName={groupName} budget={budget} />}
            {day.drawn ? (
              <ActionButton
                action="reset"
                target={day.id}
                confirmText="Reset this day's draw? Everyone's match for this day is thrown away and you'll need to draw again."
                className={secondaryButton}
              >
                Reset the draw
              </ActionButton>
            ) : (
              <ActionButton
                action="draw"
                target={day.id}
                disabled={missing > 0}
                confirmText={`Draw names for the ${count} people climbing on ${formatDate(day.date)}? After that nobody can join or leave this day unless you reset it.`}
                className={primaryButton}
              >
                🎲 Draw names
              </ActionButton>
            )}
            <ActionButton
              action="removeDay"
              target={day.id}
              confirmText={`Remove ${formatDate(day.date)} from this Secret Santa?${count ? ` The ${count} people who joined it will be taken off.` : ""}`}
              className="text-sm font-semibold text-danger hover:underline"
            >
              Remove this day
            </ActionButton>
          </div>
          {day.drawn && day.giftCounts && <OrganizerAfterDraw dayId={day.id} counts={day.giftCounts} revealed={day.revealed} />}
          {!day.drawn && missing > 0 && (
            <p className="mt-2 text-sm text-muted">A draw needs at least {MIN_PARTICIPANTS} people on the day.</p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * After the draw, opens WhatsApp with a ready message for the group chat:
 * names are drawn, open the link to see who you're buying for. It never
 * names anyone's match. On a phone it opens the app; on a computer, WhatsApp Web.
 */
function TellGroupButton({ day, code, groupName, budget }: { day: DayView; code: string; groupName: string; budget: string }) {
  function share() {
    const link = `${window.location.origin}/s/${code}`;
    const text = [
      `🎁 Names are drawn for ${groupName}, ${[formatDate(day.date), formatWhereWhen(day)].filter(Boolean).join(", ")}!`,
      `Open the link to unwrap who you're buying for${budget ? ` (budget ${formatBudget(budget)})` : ""}. Keep it secret 🤫`,
      link,
    ].join("\n");
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }
  return (
    <button type="button" onClick={share} className="rounded-lg bg-[#1f9d55] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#188a49]">
      💬 Tell the group on WhatsApp
    </button>
  );
}
