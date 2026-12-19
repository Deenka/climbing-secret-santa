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
import { googleCalendarUrl } from "@/lib/ics";
import { instagramEmbedUrl, instagramPostUrl } from "@/lib/instagram-post";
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
                  ✓ You&apos;re getting this <span className="font-normal text-muted">· undo</span>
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
          placeholder="Your own question"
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
  // With only one possible Santa there's nothing to guess.
  if (options.length < 2) return null;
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
  const who = (id: string, name: string) => (id === meId ? "You" : name);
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
            🎅 <span className={p.giverId === meId ? "font-semibold" : ""}>{who(p.giverId, p.giverName)}</span> → 🎁{" "}
            <span className={p.receiverId === meId ? "font-semibold" : ""}>{who(p.receiverId, p.receiverName)}</span>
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

/** Base64 that fits the upload limit; bigger photos are linked from Instagram instead. */
const MAX_PHOTO = 1_800_000;

/**
 * Shrinks a photo to at most 1280px on its long side, as a JPEG data URL,
 * lowering the quality until it fits. Null if it still doesn't.
 */
async function shrink(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.8, 0.65, 0.5]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= MAX_PHOTO) return url;
  }
  return null;
}

export function PhotoWall({ dayId, photos, meId, isOrganizer }: { dayId: string; photos: Photo[]; meId: string; isOrganizer: boolean }) {
  const [mode, setMode] = useState<"upload" | "instagram">("upload");
  const [photo, setPhoto] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const remove = useRun();
  const [state, action, pending] = useActionState(async (prev: SmallResult, formData: FormData) => {
    const result = await uploadPhotoAction(dayId, prev, formData);
    if (result && "ok" in result) {
      setPhoto(null);
      setLink("");
    }
    return result;
  }, null);
  const tab = (id: "upload" | "instagram") =>
    `rounded-full px-3 py-1 text-xs font-semibold ${mode === id ? "bg-brand text-white" : "bg-fill text-dim hover:text-ink"}`;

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
              <button
                type="button"
                onClick={() => setOpen(p)}
                className="block w-full overflow-hidden rounded-lg"
                aria-label={p.caption || (p.instagram ? `Instagram post from ${p.name}` : `Photo by ${p.name}`)}
              >
                {p.instagram ? (
                  <span className="flex aspect-square w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#833ab4] via-[#fd1d1d] to-[#fcb045] p-2 text-center text-white">
                    <span className="text-2xl" aria-hidden>
                      📷
                    </span>
                    <span className="line-clamp-2 text-xs font-semibold">{p.caption || "Instagram post"}</span>
                  </span>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element -- private photos served by our own route */
                  <img src={`/api/photos/${p.id}`} alt={p.caption || `Photo by ${p.name}`} loading="lazy" className="aspect-square w-full object-cover" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex gap-2" role="tablist" aria-label="Add to the wall">
        <button type="button" role="tab" aria-selected={mode === "upload"} onClick={() => setMode("upload")} className={tab("upload")}>
          📷 Upload a photo
        </button>
        <button type="button" role="tab" aria-selected={mode === "instagram"} onClick={() => setMode("instagram")} className={tab("instagram")}>
          🔗 Instagram post link
        </button>
      </div>

      <form action={action} className="mt-2 flex flex-wrap items-center gap-2">
        {mode === "upload" ? (
          <>
            <input type="hidden" name="photo" value={photo ?? ""} />
            <label className={`${secondaryButton} cursor-pointer`}>
              {preparing ? "Preparing…" : photo ? "Change photo" : "Choose a photo"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  setPreparing(true);
                  setTooBig(false);
                  try {
                    const shrunk = await shrink(file);
                    setPhoto(shrunk);
                    setTooBig(shrunk === null);
                  } catch {
                    setPhoto(null);
                  } finally {
                    setPreparing(false);
                  }
                }}
              />
            </label>
            {photo && (
              /* eslint-disable-next-line @next/next/no-img-element -- a local preview */
              <img src={photo} alt="Preview" className="h-12 w-12 rounded object-cover" />
            )}
          </>
        ) : (
          <input
            name="instagram"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            inputMode="url"
            placeholder="https://www.instagram.com/p/…"
            aria-label="Instagram post link"
            className={`${inputClass} mt-0 min-w-0 flex-1 basis-full`}
          />
        )}
        {((mode === "upload" && photo) || (mode === "instagram" && link.trim())) && (
          <>
            <input name="caption" maxLength={140} placeholder="Caption (optional)" className={`${inputClass} mt-0 min-w-0 flex-1`} />
            <button type="submit" disabled={pending} className={primaryButton}>
              {pending ? "Posting…" : "Post"}
            </button>
          </>
        )}
      </form>
      {mode === "upload" && tooBig && (
        <p className="mt-2 text-sm">
          That photo is too big to upload. Post it on Instagram and{" "}
          <button type="button" onClick={() => setMode("instagram")} className="font-semibold text-gift-ink underline">
            paste the post link
          </button>{" "}
          instead.
        </p>
      )}
      {mode === "instagram" && (
        <p className="mt-1 text-xs text-muted">Public posts show right here; private ones open on Instagram.</p>
      )}
      {state && "error" in state && <p className={errorText}>{state.error}</p>}

      {open && (
        <div
          role="dialog"
          aria-label={open.instagram ? "Instagram post" : "Photo"}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setOpen(null)}
        >
          <div className="max-h-full w-full max-w-3xl overflow-y-auto" onClick={(event) => event.stopPropagation()}>
            {open.instagram ? (
              <iframe
                src={instagramEmbedUrl(open.instagram)}
                title={open.caption || "Instagram post"}
                className="mx-auto h-[70vh] w-full max-w-md rounded-lg bg-white"
                loading="lazy"
                sandbox="allow-scripts allow-same-origin allow-popups"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- private photo */
              <img src={`/api/photos/${open.id}`} alt={open.caption || `Photo by ${open.name}`} className="mx-auto max-h-[75vh] rounded-lg" />
            )}
            <div className="mx-auto mt-2 flex max-w-md flex-wrap items-center justify-between gap-3 text-sm text-white">
              <span>
                {open.caption && <span className="font-semibold">{open.caption} · </span>}
                by {open.name}
              </span>
              <span className="flex gap-3">
                {open.instagram && (
                  <a href={instagramPostUrl(open.instagram)} target="_blank" rel="noopener noreferrer" className="hover:underline">
                    Open on Instagram
                  </a>
                )}
                {(open.userId === meId || isOrganizer) && (
                  <button
                    type="button"
                    disabled={remove.pending}
                    onClick={() =>
                      remove.run(async () => {
                        const result = await deletePhotoAction(open.id);
                        if (result && "ok" in result) setOpen(null);
                        return result;
                      })
                    }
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
            {remove.error && <p className="text-center text-sm text-red-300">{remove.error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Add to calendar ---------- */

/** "Add to Google Calendar", and an .ics file for iPhone, Mac and Outlook. */
export function AddToCalendar({
  dayId,
  date,
  startTime,
  endTime,
  title,
  place,
  details,
}: {
  dayId: string;
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  place: string;
  details: string;
}) {
  if (!startTime || !endTime) return null;
  const button = "inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 font-semibold hover:bg-fill";
  return (
    <div className="mt-3 flex flex-wrap gap-2 text-sm">
      <a href={googleCalendarUrl({ date, startTime, endTime, title, place, details })} target="_blank" rel="noopener noreferrer" className={button}>
        📅 Google Calendar
      </a>
      <a href={`/api/calendar/${dayId}`} className={button}>
        📅 iPhone / Outlook
      </a>
    </div>
  );
}
