"use client";

import { useActionState, useEffect, useState } from "react";
import {
  sendFeedbackAction,
  type FeedbackResult,
} from "@/app/feedback-actions";
import type { GoatMe } from "@/components/goat/Goat";
import { GoatAiPanel } from "@/components/goat/GoatAiPanel";
import { COFFEE_URL } from "@/lib/support";

/**
 * What opens when you click the goat: send a bug report, an idea or a
 * message to the person who runs the app, or chat with the goat through
 * your own AI (see GoatAiPanel).
 */

type Tab = "bug" | "idea" | "message" | "agent";

const TABS: { id: Tab; label: string; placeholder: string }[] = [
  {
    id: "bug",
    label: "🐞 Bug",
    placeholder:
      "What went wrong? What did you click, and what did you expect?",
  },
  {
    id: "idea",
    label: "💡 Idea",
    placeholder: "What would make this better for your climbing crew?",
  },
  {
    id: "message",
    label: "💬 Message",
    placeholder: "Say hi, ask a question, send some beta…",
  },
  {
    id: "agent",
    label: "🤖 Your AI",
    placeholder:
      "What should your agent do here? e.g. pick my gift, remind me of my Santa day…",
  },
];

const field =
  "w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-gift focus:outline-none";

export function GoatMenu({
  me,
  onClose,
}: {
  me?: GoatMe;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("idea");
  const [state, action, pending] = useActionState<FeedbackResult, FormData>(
    sendFeedbackAction,
    null,
  );
  const current = TABS.find((t) => t.id === tab)!;
  const sent = state && "ok" in state;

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
        <p className="font-festive text-xl font-bold text-gift-ink">
          Baaa! How can I help?
        </p>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2 text-lg leading-none text-dim hover:bg-fill hover:text-ink"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      {sent ? (
        <div className="mt-3 rounded-lg bg-pine-soft p-3 text-sm text-pine-ink">
          Thanks! It&apos;s in the goat&apos;s inbox and Data Driven will read
          it. 🐐
          <button
            type="button"
            onClick={onClose}
            className="mt-2 block font-semibold underline"
          >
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

          {tab === "agent" && <GoatAiPanel onSuggest={() => setTab("idea")} />}

          {tab !== "agent" && (
            <form action={action} className="mt-3 space-y-2">
              <input type="hidden" name="kind" value={tab} />
              <input
                type="hidden"
                name="page"
                value={
                  typeof location === "undefined" ? "/" : location.pathname
                }
              />
              {/* Honeypot: hidden from people, filled in by bots. */}
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
                aria-hidden
              />
              <textarea
                key={tab}
                name="message"
                required
                rows={4}
                maxLength={2000}
                placeholder={current.placeholder}
                className={field}
                aria-label="Your message"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  name="name"
                  required
                  defaultValue={me?.name}
                  placeholder="Your name *"
                  autoComplete="name"
                  className={field}
                  maxLength={80}
                  aria-label="Your name"
                />
                <input
                  name="email"
                  type="email"
                  required
                  defaultValue={me?.email}
                  placeholder="Your email *"
                  autoComplete="email"
                  className={field}
                  maxLength={200}
                  aria-label="Your email"
                />
              </div>
              {state && "error" in state && (
                <p className="text-xs text-brand-ink">{state.error}</p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-lg bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
              >
                {pending ? "Sending…" : "Send to Data Driven"}
              </button>
              <p className="text-center text-[11px] text-muted">
                Data Driven replies to this email.
              </p>
              <a
                href={COFFEE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-center text-xs font-semibold text-gift-ink hover:underline"
              >
                ☕ Like the app? Buy Data Driven a coffee
              </a>
            </form>
          )}
        </>
      )}
    </div>
  );
}
