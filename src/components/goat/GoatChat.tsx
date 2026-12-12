"use client";

import type Anthropic from "@anthropic-ai/sdk";
import { useEffect, useRef, useState } from "react";
import { GOAT_NAME, GOAT_STARTERS, GOAT_SYSTEM_PROMPT } from "@/lib/goat-persona";

/**
 * Chat with the goat through the visitor's own Claude API key. Requests go
 * straight from this browser to Anthropic; the conversation is kept only in
 * this component and is gone when the menu closes.
 */

type Line = { role: "user" | "assistant"; text: string };

const MODEL = "claude-opus-5-5";
const MAX_INPUT = 1000;
// Only the most recent turns are sent, to keep each request small and cheap.
const HISTORY_TURNS = 20;

const GREETING = `Baaa! I'm ${GOAT_NAME}, your Christmas crag goat 🐐🎄 Want a wild climbing fact, a bouldering tip, or help picking a gift?`;

export function GoatChat({ apiKey, onForget }: { apiKey: string; onForget: () => void }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientRef = useRef<Anthropic | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [lines]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  async function client(): Promise<Anthropic> {
    if (!clientRef.current) {
      const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
      // The key is the visitor's own and stays in their browser, so the
      // browser calls Anthropic directly; this app's server never sees it.
      clientRef.current = new AnthropicClient({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 });
    }
    return clientRef.current;
  }

  async function send(text: string) {
    const question = text.trim().slice(0, MAX_INPUT);
    if (!question || busy) return;
    setError(null);
    setInput("");
    const history: Line[] = [...lines, { role: "user", text: question }];
    setLines([...history, { role: "assistant", text: "" }]);
    setBusy(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let reply = "";
    try {
      const { default: AnthropicClient } = await import("@anthropic-ai/sdk");
      try {
        const stream = (await client()).beta.messages.stream(
          {
            model: MODEL,
            max_tokens: 4000,
            output_config: { effort: "low" },
            // If a safety check declines, Anthropic retries on a fallback model.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            system: GOAT_SYSTEM_PROMPT,
            messages: history.slice(-HISTORY_TURNS).map((line) => ({ role: line.role, content: line.text })),
          },
          { signal: controller.signal },
        );
        stream.on("text", (delta) => {
          reply += delta;
          setLines([...history, { role: "assistant", text: reply }]);
        });
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" || !reply.trim()) {
          reply = "Baa, I can't help with that one. Ask me about climbing, bouldering or Christmas gifts instead! 🧗";
        } else if (final.stop_reason === "max_tokens") {
          reply += " …";
        }
        setLines([...history, { role: "assistant", text: reply }]);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLines(history);
        if (err instanceof AnthropicClient.AuthenticationError) setError("That key didn't work. Check it, or remove it and paste it again.");
        else if (err instanceof AnthropicClient.PermissionDeniedError) setError("This key isn't allowed to use Claude. Check its permissions in the Claude Console.");
        else if (err instanceof AnthropicClient.RateLimitError) setError("Too many messages at once. Give the goat a minute to catch its breath.");
        else if (err instanceof AnthropicClient.BadRequestError) setError("Anthropic turned that request down. If your account is out of credit, top it up in the Claude Console.");
        else if (err instanceof AnthropicClient.APIConnectionError) setError("Couldn't reach Anthropic. Check your connection and try again.");
        else if (err instanceof AnthropicClient.APIError) setError(`Anthropic had a problem (${err.status ?? "error"}). Try again in a moment.`);
        else setError("Something went wrong. Try again.");
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  const shown: Line[] = [{ role: "assistant", text: GREETING }, ...lines];

  return (
    <div className="mt-3">
      <div ref={scrollRef} className="goat-chat-log" aria-live="polite">
        {shown.map((line, i) => (
          <p key={i} className={line.role === "user" ? "goat-chat-user" : "goat-chat-goat"}>
            {line.text || (busy && i === shown.length - 1 ? "…" : "")}
          </p>
        ))}
        {lines.length === 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {GOAT_STARTERS.map((starter) => (
              <button key={starter} type="button" onClick={() => send(starter)} className="rounded-full bg-fill px-2.5 py-1 text-xs font-semibold text-ink hover:bg-line-strong">
                {starter}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-brand-ink">{error}</p>}

      <form
        className="mt-2 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={MAX_INPUT}
          placeholder={`Ask ${GOAT_NAME} anything about climbing…`}
          aria-label={`Message ${GOAT_NAME}`}
          className="min-w-0 flex-1 rounded-lg border border-line bg-field px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-gift focus:outline-none"
        />
        <button type="submit" disabled={busy || !input.trim()} className="rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
          {busy ? "…" : "Send"}
        </button>
      </form>

      <p className="mt-2 text-[11px] leading-snug text-muted">
        Chatting through your own Claude key: messages go from your browser straight to Anthropic, are billed to your account, and aren&apos;t saved here. {GOAT_NAME} is an AI and can be wrong; for anything safety-related, check with a qualified instructor.{" "}
        <button type="button" onClick={onForget} className="font-semibold text-dim underline hover:text-ink">
          Disconnect and forget my key
        </button>
      </p>
    </div>
  );
}
