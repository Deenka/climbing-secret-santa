"use client";

import { useState, useTransition } from "react";
import { chooseGiftAction, suggestGiftsAction, type FormState } from "@/app/actions";
import { errorBox, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import type { StoredIdea } from "@/lib/db";

const badge = (idea: StoredIdea) => {
  if (idea.key.startsWith("scav-")) return { label: "Scavenger · recycled rope", tone: "bg-gift-soft text-gift-ink" };
  if (idea.key.startsWith("gym-")) return { label: "Gym gift card", tone: "bg-pine-soft text-pine-ink" };
  if (idea.source === "ai") return { label: "AI idea", tone: "bg-fill text-dim" };
  return null;
};

/**
 * Gift ideas for the Santa's match. Each idea goes to only one Santa per day,
 * so people in the same circle don't buy the same thing.
 */
export function GiftIdeas({
  dayId,
  ideas,
  ownAiPrompt,
}: {
  dayId: string;
  ideas: StoredIdea[];
  ownAiPrompt: string;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>(null);
  const chosen = ideas.find((idea) => idea.chosen);

  const run = (action: () => Promise<FormState>) =>
    startTransition(async () => {
      setResult(await action());
    });

  return (
    <section className="mt-6 border-t border-gift/30 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-festive text-2xl font-bold">🎁 Gift ideas</h3>
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => suggestGiftsAction(dayId))}
          className={ideas.length ? secondaryButton : primaryButton}
        >
          {pending ? "Thinking…" : ideas.length ? "✨ More ideas" : "✨ Suggest gift ideas"}
        </button>
      </div>
      {ideas.length === 0 && (
        <p className="mt-2 text-sm text-dim">
          Stuck? Get ideas picked for their climbing and wishlist. Nobody else in your circle gets the same ones.
        </p>
      )}

      {result && "error" in result && (
        <p role="alert" className={`${errorBox} mt-3`}>
          {result.error}
        </p>
      )}

      {ideas.length > 0 && (
        <ul className="mt-4 space-y-3">
          {ideas.map((idea) => {
            const tag = badge(idea);
            return (
              <li
                key={idea.key}
                className={`rounded-xl border px-4 py-3 ${
                  idea.chosen ? "border-pine bg-pine-soft/40" : "border-line bg-fill/40"
                } ${chosen && !idea.chosen ? "opacity-60" : ""}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <p className="font-semibold">{idea.title}</p>
                  {idea.price !== null && <span className="text-sm text-dim">~£{idea.price}</span>}
                </div>
                {tag && (
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${tag.tone}`}>
                    {tag.label}
                  </span>
                )}
                <p className="mt-1.5 text-sm">{idea.why}</p>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
                  {idea.url && (
                    <a href={idea.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-gift-ink hover:underline">
                      Have a look ↗
                    </a>
                  )}
                  {idea.chosen ? (
                    <span className="flex items-center gap-3">
                      <span className="font-semibold text-pine-ink">✓ You&apos;re getting this</span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => run(() => chooseGiftAction(dayId, null))}
                        className="text-dim hover:underline"
                      >
                        Undo
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => run(() => chooseGiftAction(dayId, idea.key))}
                      className="font-semibold text-pine-ink hover:underline"
                    >
                      I&apos;ll get this
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <OwnAiPrompt prompt={ownAiPrompt} />
    </section>
  );
}

/** A ready prompt to paste into the Santa's own AI assistant. */
function OwnAiPrompt({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);
  const links = [
    { name: "ChatGPT", url: `https://chatgpt.com/?q=${encodeURIComponent(prompt)}` },
    { name: "Claude", url: `https://claude.ai/new?q=${encodeURIComponent(prompt)}` },
    { name: "Meta AI", url: "https://www.meta.ai/" },
  ];

  return (
    <details className="mt-5 rounded-xl border border-line bg-fill/30 px-4 py-3">
      <summary className="cursor-pointer text-sm font-semibold">🤖 Ask your own AI instead</summary>
      <p className="mt-2 text-sm text-dim">
        Copy this into any assistant (ChatGPT, Claude, Meta AI…). It has their climbing and wishlist, the budget,
        and the ideas other Santas already have. No names.
      </p>
      <textarea readOnly value={prompt} rows={7} className={`${inputClass} font-mono text-xs`} onFocus={(e) => e.target.select()} />
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          className={secondaryButton}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // Clipboard blocked: the text can still be selected by hand.
            }
          }}
        >
          {copied ? "Copied" : "Copy prompt"}
        </button>
        {links.map((link) => (
          <a key={link.name} href={link.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-gift-ink hover:underline">
            Open {link.name} ↗
          </a>
        ))}
      </div>
    </details>
  );
}
