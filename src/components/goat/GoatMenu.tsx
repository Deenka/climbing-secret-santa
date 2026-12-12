"use client";

import { useActionState, useEffect, useState } from "react";
import { sendFeedbackAction, type FeedbackResult } from "@/app/feedback-actions";

/**
 * What opens when you click the goat: send a bug report, an idea or a
 * message to the person who runs the app, or bring your own AI. Nothing
 * here asks for API keys: "Connect your agent" collects which agent people
 * want, so the right integration gets built.
 */

type Tab = "bug" | "idea" | "message" | "agent";

const TABS: { id: Tab; label: string; placeholder: string }[] = [
  { id: "bug", label: "🐞 Bug", placeholder: "What went wrong? What did you click, and what did you expect?" },
  { id: "idea", label: "💡 Idea", placeholder: "What would make this better for your climbing crew?" },
  { id: "message", label: "💬 Message", placeholder: "Say hi, ask a question, send some beta…" },
  { id: "agent", label: "🤖 Your AI", placeholder: "What should your agent do here? e.g. pick my gift, remind me of my Santa day…" },
];

const AGENTS = ["ChatGPT", "Claude", "Meta AI", "Gemini", "Other"];

const HELPER_PROMPT =
  "I'm in a Secret Santa with my climbing friends. Help me pick a gift a climber would actually love. " +
  "Ask me what they climb (bouldering, sport, trad, gym), how long they've climbed, what they already have, and the budget. " +
  "Then suggest 5 ideas with rough prices, including one piece from Scavenger (madebyscavenger.com, made from retired climbing rope) " +
  "and a gift card for their climbing gym.";

const field = "w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-gift focus:outline-none";

export function GoatMenu({ signedIn, onClose }: { signedIn: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("idea");
  const [state, action, pending] = useActionState<FeedbackResult, FormData>(sendFeedbackAction, null);
  const [copied, setCopied] = useState(false);
  const current = TABS.find((t) => t.id === tab)!;
  const sent = state && "ok" in state;
  const encoded = encodeURIComponent(HELPER_PROMPT);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="goat-menu" role="dialog" aria-label="Talk to the goat">
      <div className="flex items-start justify-between gap-2">
        <p className="font-festive text-xl font-bold text-gift-ink">Baaa! How can I help?</p>
        <button type="button" onClick={onClose} className="rounded-md px-2 text-lg leading-none text-dim hover:bg-fill hover:text-ink" aria-label="Close">
          ×
        </button>
      </div>

      {sent ? (
        <div className="mt-3 rounded-lg bg-pine-soft p-3 text-sm text-pine-ink">
          Thanks! It&apos;s in the goat&apos;s inbox and Data Driven will read it. 🐐
          <button type="button" onClick={onClose} className="mt-2 block font-semibold underline">
            Close
          </button>
        </div>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-4 gap-1" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-1 py-1.5 text-xs font-semibold ${tab === t.id ? "bg-brand text-white" : "bg-fill text-dim hover:text-ink"}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "agent" && (
            <div className="mt-3 rounded-lg border border-line p-3 text-xs text-dim">
              <p className="font-semibold text-ink">Ask your own AI for gift ideas now</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-md bg-fill px-2 py-1 font-semibold text-ink hover:bg-line-strong"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(HELPER_PROMPT);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  {copied ? "✓ Copied" : "Copy prompt"}
                </button>
                <a className="rounded-md bg-fill px-2 py-1 font-semibold text-ink hover:bg-line-strong" href={`https://chatgpt.com/?q=${encoded}`} target="_blank" rel="noreferrer">
                  ChatGPT ↗
                </a>
                <a className="rounded-md bg-fill px-2 py-1 font-semibold text-ink hover:bg-line-strong" href={`https://claude.ai/new?q=${encoded}`} target="_blank" rel="noreferrer">
                  Claude ↗
                </a>
                <a className="rounded-md bg-fill px-2 py-1 font-semibold text-ink hover:bg-line-strong" href="https://www.meta.ai/" target="_blank" rel="noreferrer">
                  Meta AI ↗
                </a>
              </div>
              <p className="mt-2">
                Want your agent or copilot to use this app directly (an API or MCP connection)? Tell us which one and what it should do, and
                we&apos;ll build the connection. Never paste API keys here.
              </p>
            </div>
          )}

          <form action={action} className="mt-3 space-y-2">
            <input type="hidden" name="kind" value={tab} />
            <input type="hidden" name="page" value={typeof location === "undefined" ? "/" : location.pathname} />
            {/* Honeypot: hidden from people, filled in by bots. */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            {tab === "agent" && (
              <select name="agent" className={field} defaultValue="" aria-label="Which agent">
                <option value="" disabled>
                  Which agent do you use?
                </option>
                {AGENTS.map((agent) => (
                  <option key={agent}>{agent}</option>
                ))}
              </select>
            )}
            <textarea key={tab} name="message" required rows={4} maxLength={2000} placeholder={current.placeholder} className={field} aria-label="Your message" />
            {!signedIn && <input name="contact" placeholder="Email or @instagram, if you'd like a reply" className={field} maxLength={200} />}
            {state && "error" in state && <p className="text-xs text-brand-ink">{state.error}</p>}
            <button type="submit" disabled={pending} className="w-full rounded-lg bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
              {pending ? "Sending…" : tab === "agent" ? "Request this connection" : "Send to Data Driven"}
            </button>
            {signedIn && <p className="text-center text-[11px] text-muted">Sent with your name, so Data Driven can reply.</p>}
          </form>
        </>
      )}
    </div>
  );
}
