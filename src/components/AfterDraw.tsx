"use client";

import { useActionState, useState, useTransition } from "react";
import {
  answerQuestionAction,
  askQuestionAction,
  claimWishAction,
  deletePhotoAction,
  giftStatusAction,
  guessSantaAction,
  revealAction,
  thanksAction,
  uploadPhotoAction,
  type SmallResult,
} from "@/app/after-draw-actions";
import { inputClass, primaryButton, secondaryButton } from "@/components/ui";
import type { GiftStatus, Photo, Question, RevealPair } from "@/lib/after-draw";
import { wishlistItems } from "@/lib/wishlist";

/*
 * The parts of a session that start once names are drawn. Each one only
 * gets the data its viewer may see (see src/lib/after-draw.ts).
 */

const errorText = "mt-1 text-sm text-brand-ink";
const chip = "rounded-full border border-line-strong px-3 py-1 text-sm hover:bg-fill disabled:opacity-60";

/** Runs a plain server action and keeps its error. */
function useRun() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<SmallResult>) =>
    start(async () => {
      const result = await action();
      setError(result && "error" in result ? result.error : null);
    });
  return { pending, error, run };
}

/* ---------- Wishlist with "I'll get this" ---------- */

/**
 * The match's wishlist, one item per line, each with "I'll get this". Other
 * Santas of the same person see it as taken. The owner never sees this.
 */
export function WishlistClaims({ dayId, wishlist, claims }: { dayId: string; wishlist: string; claims: { key: string; mine: boolean }[] }) {
  const items = wishlistItems(wishlist);
  const { pending, error, run } = useRun();
  if (items.length === 0) return <p className="mt-1">Nothing yet. Check back later, or surprise them!</p>;
  return (
    <div className="mt-1">
      <ul className="space-y-1.5">
        {items.map((item) => {
          const claim = claims.find((c) => c.key === item.key);
          return (
            <li key={item.key} className="flex items-center justify-between gap-3 rounded-lg bg-fill/50 px-3 py-2">
              <span className={claim && !claim.mine ? "text-muted line-through" : ""}>{item.text}</span>
              {!claim && (
                <button type="button" disabled={pending} onClick={() => run(() => claimWishAction(dayId, item.key, true))} className={`${chip} shrink-0`}>
                  I&apos;ll get this
                </button>
              )}
              {claim?.mine && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => claimWishAction(dayId, item.key, false))}
                  className="shrink-0 text-sm font-semibold text-pine-ink hover:underline"
                  title="Undo"
                >
                  ✓ You&apos;re getting this
                </button>
              )}
              {claim && !claim.mine && <span className="shrink-0 text-xs text-muted">Another Santa has it</span>}
            </li>
          );
        })}
      </ul>
      <p className="mt-1 text-xs text-muted">They never see what&apos;s claimed. It just stops two Santas buying the same thing.</p>
      {error && <p className={errorText}>{error}</p>}
    </div>
  );
}

/* ---------- Gift status ---------- */

const STATUS_LABELS: { id: GiftStatus; label: string }[] = [
  { id: "", label: "Not yet" },
  { id: "bought", label: "🛍️ Bought" },
  { id: "given", label: "🎁 Handed over" },
];

export function GiftStatusPicker({ dayId, status }: { dayId: string; status: GiftStatus }) {
  const { pending, error, run } = useRun();
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-dim">Your present</p>
      <div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label="Your present">
        {STATUS_LABELS.map((s) => (
          <button
            key={s.id || "none"}
            type="button"
            role="radio"
            aria-checked={status === s.id}
            disabled={pending}
            onClick={() => status !== s.id && run(() => giftStatusAction(dayId, s.id))}
            className={`${chip} ${status === s.id ? "border-brand bg-brand text-white" : ""}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted">The organizer only sees how many presents are ready, not whose.</p>
      {error && <p className={errorText}>{error}</p>}
    </div>
  );
}

/* ---------- Anonymous questions ---------- */

const PRESET_QUESTIONS = [
  "What's your climbing shoe size?",
  "Harness size?",
  "Chalk: loose, block or liquid?",
  "T-shirt or hoodie size?",
  "What are you projecting right now?",
  "Favourite snack after a session?",
  "Anything you're allergic to?",
];

/** The Santa asks their match questions, anonymously, and sees the answers. */
export function AskSanta({ dayId, name, questions }: { dayId: string; name: string; questions: Question[] }) {
  const [draft, setDraft] = useState("");
  const [state, action, pending] = useActionState(async (prev: SmallResult, formData: FormData) => {
    const result = await askQuestionAction(dayId, prev, formData);
    if (result && "ok" in result) setDraft("");
    return result;
  }, null);
  const first = name.split(" ")[0] || name;
  return (
    <div className="mt-4 rounded-xl border border-line-strong bg-fill/40 p-3">
      <p className="text-sm font-semibold">🤫 Ask {first} anonymously</p>
      <p className="text-xs text-muted">They answer without knowing it&apos;s you.</p>
      {questions.length > 0 && (
        <ul className="mt-2 space-y-2 text-sm">
          {questions.map((q) => (
            <li key={q.id}>
              <p className="font-medium">❓ {q.question}</p>
              <p className={q.answer ? "text-pine-ink" : "text-muted"}>{q.answer ? `💬 ${q.answer}` : "Waiting for an answer…"}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PRESET_QUESTIONS.filter((p) => !questions.some((q) => q.question === p)).map((p) => (
          <button key={p} type="button" onClick={() => setDraft(p)} className="rounded-full bg-fill px-2.5 py-1 text-xs hover:text-ink">
            {p}
          </button>
        ))}
      </div>
      <form action={action} className="mt-2 flex gap-2">
        <input
          name="question"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={300}
          placeholder="Or write your own question"
          aria-label="Your question"
          className={`${inputClass} mt-0`}
        />
        <button type="submit" disabled={pending} className={`${secondaryButton} shrink-0`}>
          {pending ? "…" : "Ask"}
        </button>
      </form>
      {state && "error" in state && <p className={errorText}>{state.error}</p>}
    </div>
  );
}

/** Questions the viewer's Santa asked them. Who asked is never shown. */
export function QuestionsForMe({ questions }: { questions: Question[] }) {
  if (questions.length === 0) return null;
  const open = questions.filter((q) => !q.answer).length;
  return (
    <div className="mt-4 rounded-xl border border-gift/50 bg-gift-soft/20 p-3">
      <p className="text-sm font-semibold">
        🎅 Your Secret Santa has {questions.length === 1 ? "a question" : "questions"}
        {open > 0 && <span className="font-normal text-muted"> ({open} to answer)</span>}
      </p>
      <ul className="mt-2 space-y-3">
        {questions.map((q) => (
          <AnswerRow key={q.id} question={q} />
        ))}
      </ul>
    </div>
  );
}

function AnswerRow({ question }: { question: Question }) {
  const [editing, setEditing] = useState(!question.answer);
  const [state, action, pending] = useActionState(async (prev: SmallResult, formData: FormData) => {
    const result = await answerQuestionAction(question.id, prev, formData);
    if (result && "ok" in result) setEditing(false);
    return result;
  }, null);
  return (
    <li className="text-sm">
      <p className="font-medium">❓ {question.question}</p>
      {editing ? (
        <form action={action} className="mt-1 flex gap-2">
          <input
            name="answer"
            defaultValue={question.answer}
            maxLength={500}
            placeholder="Your answer"
            aria-label={`Answer: ${question.question}`}
            className={`${inputClass} mt-0`}
          />
          <button type="submit" disabled={pending} className={`${secondaryButton} shrink-0`}>
            {pending ? "…" : "Answer"}
          </button>
        </form>
      ) : (
        <p className="text-pine-ink">
          💬 {question.answer}{" "}
          <button type="button" onClick={() => setEditing(true)} className="text-xs text-muted hover:underline">
            edit
          </button>
        </p>
      )}
      {state && "error" in state && <p className={errorText}>{state.error}</p>}
    </li>
  );
}

/* ---------- Guess your Santa ---------- */

export function GuessSanta({ dayId, options, guess }: { dayId: string; options: { userId: string; name: string }[]; guess: string | null }) {
  const { pending, error, run } = useRun();
  if (options.length === 0) return null;
  return (
    <div className="mt-4 rounded-xl border border-line-strong bg-fill/40 p-3">
      <p className="text-sm font-semibold">🕵️ Who do you think your Santa is?</p>
      <p className="text-xs text-muted">Pick before the reveal. You can change your mind until then.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.userId}
            type="button"
            disabled={pending}
            onClick={() => guess !== o.userId && run(() => guessSantaAction(dayId, o.userId))}
            className={`${chip} ${guess === o.userId ? "border-brand bg-brand text-white" : ""}`}
          >
            {o.name}
          </button>
        ))}
      </div>
      {error && <p className={errorText}>{error}</p>}
    </div>
  );
}

/* ---------- The reveal ---------- */

export function RevealResults({ dayId, pairs, meId }: { dayId: string; pairs: RevealPair[]; meId: string }) {
  const mine = pairs.find((p) => p.receiverId === meId);
  const thanked = pairs.find((p) => p.giverId === meId);
  const guessed = pairs.filter((p) => p.guessedName);
  const right = guessed.filter((p) => p.guessedRight).length;
  return (
    <div className="mt-4 rounded-2xl border border-gift/50 p-4">
      <p className="font-festive text-2xl font-bold text-gift-ink">🎉 The Santas are revealed!</p>
      {mine && (
        <div className="mt-2">
          <p>
            Your Secret Santa was <span className="font-semibold">{mine.giverName}</span> 🎅
          </p>
          {mine.guessedName && (
            <p className="text-sm text-dim">
              {mine.guessedRight ? "✅ You guessed right!" : `You guessed ${mine.guessedName}. So close… or not! 😄`}
            </p>
          )}
          <ThanksForm dayId={dayId} santa={mine.giverName} thanks={mine.thanks} />
        </div>
      )}
      {thanked?.thanks && (
        <p className="mt-3 rounded-lg bg-pine-soft/40 px-3 py-2 text-sm">
          💌 {thanked.receiverName} says: “{thanked.thanks}”
        </p>
      )}
      <p className="mt-4 text-sm font-semibold">Who gave to whom</p>
      <ul className="mt-1 space-y-1 text-sm">
        {pairs.map((p) => (
          <li key={p.giverId}>
            🎅 {p.giverName} → 🎁 {p.receiverName}
            {p.guessedName && <span className="text-muted">{p.guessedRight ? " · guessed it ✅" : ` · guessed ${p.guessedName}`}</span>}
          </li>
        ))}
      </ul>
      {guessed.length > 0 && (
        <p className="mt-2 text-sm text-dim">
          {right} of {guessed.length} guessed their Santa.
        </p>
      )}
    </div>
  );
}

function ThanksForm({ dayId, santa, thanks }: { dayId: string; santa: string; thanks: string }) {
  const [editing, setEditing] = useState(!thanks);
  const [state, action, pending] = useActionState(async (prev: SmallResult, formData: FormData) => {
    const result = await thanksAction(dayId, prev, formData);
    if (result && "ok" in result) setEditing(false);
    return result;
  }, null);
  const first = santa.split(" ")[0] || santa;
  if (!editing) {
    return (
      <p className="mt-2 text-sm">
        💌 You thanked {first}: “{thanks}”{" "}
        <button type="button" onClick={() => setEditing(true)} className="text-xs text-muted hover:underline">
          edit
        </button>
      </p>
    );
  }
  return (
    <form action={action} className="mt-2 flex gap-2">
      <input
        name="thanks"
        defaultValue={thanks}
        maxLength={500}
        placeholder={`Say thanks to ${first}`}
        aria-label={`Thank-you note to ${first}`}
        className={`${inputClass} mt-0`}
      />
      <button type="submit" disabled={pending} className={`${primaryButton} shrink-0`}>
        {pending ? "…" : "Send 💌"}
      </button>
      {state && "error" in state && <p className={errorText}>{state.error}</p>}
    </form>
  );
}

/** Organizer: how many presents are ready, and the reveal button. */
export function OrganizerAfterDraw({
  dayId,
  counts,
  revealed,
}: {
  dayId: string;
  counts: { none: number; bought: number; given: number };
  revealed: boolean;
}) {
  const { pending, error, run } = useRun();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mt-3 w-full">
      <p className="text-sm">
        🎁 Presents: <span className="font-semibold">{counts.given}</span> handed over ·{" "}
        <span className="font-semibold">{counts.bought}</span> bought · <span className="font-semibold">{counts.none}</span> not yet
      </p>
      {!revealed &&
        (confirming ? (
          <span className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            Show everyone who was whose Santa?
            <button type="button" disabled={pending} onClick={() => run(() => revealAction(dayId))} className={primaryButton}>
              Yes, reveal
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={`${secondaryButton} mt-2`}>
            🎉 Reveal the Santas
          </button>
        ))}
      {!revealed && <p className="mt-1 text-xs text-muted">Or it happens by itself the day after the session.</p>}
      {error && <p className={errorText}>{error}</p>}
    </div>
  );
}

/* ---------- Photo wall ---------- */

/** Shrinks a photo to at most 1280px on its long side, as a JPEG data URL. */
async function shrink(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.8);
}

export function PhotoWall({ dayId, photos, meId, isOrganizer }: { dayId: string; photos: Photo[]; meId: string; isOrganizer: boolean }) {
  const [photo, setPhoto] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const remove = useRun();
  const [state, action, pending] = useActionState(async (prev: SmallResult, formData: FormData) => {
    const result = await uploadPhotoAction(dayId, prev, formData);
    if (result && "ok" in result) setPhoto(null);
    return result;
  }, null);

  return (
    <div className="mt-5">
      <h3 className="text-sm font-semibold">
        📸 Session photos <span className="font-normal text-muted">({photos.length})</span>
      </h3>
      <p className="text-xs text-muted">Only people in this session and the organizer see these.</p>
      {photos.length > 0 && (
        <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpen(p)} className="block w-full overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element -- private photos served by our own route */}
                <img src={`/api/photos/${p.id}`} alt={p.caption || `Photo by ${p.name}`} loading="lazy" className="aspect-square w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
        <input type="hidden" name="photo" value={photo ?? ""} />
        <label className={`${secondaryButton} cursor-pointer`}>
          {preparing ? "Preparing…" : photo ? "📷 Change photo" : "📷 Add a photo"}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setPreparing(true);
              try {
                setPhoto(await shrink(file));
              } catch {
                setPhoto(null);
              } finally {
                setPreparing(false);
              }
            }}
          />
        </label>
        {photo && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
            <img src={photo} alt="Preview" className="h-12 w-12 rounded object-cover" />
            <input name="caption" maxLength={140} placeholder="Caption (optional)" className={`${inputClass} mt-0 min-w-0 flex-1`} />
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Uploading…" : "Post"}
            </button>
          </>
        )}
      </form>
      {state && "error" in state && <p className={errorText}>{state.error}</p>}

      {open && (
        <div
          role="dialog"
          aria-label="Photo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(null)}
        >
          <div className="max-h-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element -- private photo */}
            <img src={`/api/photos/${open.id}`} alt={open.caption || `Photo by ${open.name}`} className="max-h-[75vh] rounded-lg" />
            <div className="mt-2 flex items-center justify-between gap-3 text-sm text-white">
              <span>
                {open.caption && <span className="font-semibold">{open.caption} · </span>}
                by {open.name}
              </span>
              <span className="flex gap-3">
                {(open.userId === meId || isOrganizer) && (
                  <button
                    type="button"
                    disabled={remove.pending}
                    onClick={() => remove.run(async () => {
                      const result = await deletePhotoAction(open.id);
                      if (result && "ok" in result) setOpen(null);
                      return result;
                    })}
                    className="text-red-300 hover:underline"
                  >
                    Remove
                  </button>
                )}
                <button type="button" onClick={() => setOpen(null)} className="hover:underline">
                  Close
                </button>
              </span>
            </div>
            {remove.error && <p className="text-sm text-red-300">{remove.error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Add to calendar ---------- */

const stamp = (date: string, time: string) => `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;

/** "Add to Google Calendar" and an .ics file for Apple and Outlook calendars. */
export function AddToCalendar({
  date,
  startTime,
  endTime,
  title,
  place,
  details,
}: {
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  place: string;
  details: string;
}) {
  if (!startTime || !endTime) return null;
  const start = stamp(date, startTime);
  const end = stamp(date, endTime);
  const google = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    location: place,
    details,
  })}`;
  const escape = (value: string) => value.replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Climbing Secret Santa//EN",
    "BEGIN:VEVENT",
    `UID:${start}-${Math.abs(hash(title + place))}@climbing-secret-santa`,
    `DTSTAMP:${start}Z`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escape(title)}`,
    `LOCATION:${escape(place)}`,
    `DESCRIPTION:${escape(details)}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(`Tomorrow: ${title}. Don't forget the present!`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return (
    <div className="mt-3 flex flex-wrap gap-2 text-sm">
      <a href={google} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 font-semibold hover:bg-fill">
        📅 Google Calendar
      </a>
      <a
        href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}
        download="secret-santa.ics"
        className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 font-semibold hover:bg-fill"
      >
        📅 Apple / Outlook
      </a>
    </div>
  );
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return h;
}
