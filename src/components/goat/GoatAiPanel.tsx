"use client";

import { useState } from "react";
import { forgetAiKey, looksLikeAnthropicKey, saveAiKey, useAiKey } from "@/components/goat/aiKey";
import { GoatChat } from "@/components/goat/GoatChat";
import { GOAT_APP_PROMPT, GOAT_NAME } from "@/lib/goat-persona";

/**
 * The goat menu's "Your AI" tab: chat with the goat in the app through your
 * own Claude API key, or open the goat in ChatGPT, Claude or Meta AI.
 */
export function GoatAiPanel({ onSuggest }: { onSuggest: () => void }) {
  const apiKey = useAiKey();
  const [draft, setDraft] = useState("");
  const [remember, setRemember] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (apiKey) return <GoatChat apiKey={apiKey} onForget={() => forgetAiKey()} />;

  const encoded = encodeURIComponent(GOAT_APP_PROMPT);
  const chip = "rounded-md bg-fill px-2 py-1 font-semibold text-ink hover:bg-line-strong";

  return (
    <div className="mt-3 space-y-3 text-xs text-dim">
      <section className="rounded-lg border border-line p-3">
        <p className="font-semibold text-ink">Chat with {GOAT_NAME} here, using your own Claude</p>
        <p className="mt-1">
          Paste a Claude API key from{" "}
          <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noreferrer" className="font-semibold text-gift-ink underline">
            the Claude Console
          </a>
          . Chats are billed to your Anthropic account.
        </p>
        <form
          className="mt-2 space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!looksLikeAnthropicKey(draft)) {
              setProblem("That doesn't look like a Claude API key. It starts with sk-ant-.");
              return;
            }
            saveAiKey(draft, remember);
            setDraft("");
          }}
        >
          <input
            type="password"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setProblem(null);
            }}
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-…"
            aria-label="Your Claude API key"
            className="w-full rounded-lg border border-line bg-field px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-gift focus:outline-none"
          />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
            Remember on this device (otherwise it&apos;s forgotten when you close the tab)
          </label>
          {problem && <p className="text-brand-ink">{problem}</p>}
          <button type="submit" className="w-full rounded-lg bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-dark">
            Connect and chat
          </button>
        </form>
        <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted">
          <li>Your key stays in this browser and goes only to Anthropic. It is never sent to this app&apos;s server.</li>
          <li>Use a key made just for this, with a monthly spend limit, and delete it when you&apos;re done.</li>
          <li>Only connect on your own device, never on a shared computer.</li>
        </ul>
      </section>

      <section className="rounded-lg border border-line p-3">
        <p className="font-semibold text-ink">No key? Chat with {GOAT_NAME} in your AI app</p>
        <p className="mt-1">This opens a new chat with the goat&apos;s character and rules already in it.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <a className={chip} href={`https://claude.ai/new?q=${encoded}`} target="_blank" rel="noreferrer">
            Claude ↗
          </a>
          <a className={chip} href={`https://chatgpt.com/?q=${encoded}`} target="_blank" rel="noreferrer">
            ChatGPT ↗
          </a>
          <button
            type="button"
            className={chip}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(GOAT_APP_PROMPT);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "✓ Copied" : "Copy for Meta AI or others"}
          </button>
        </div>
      </section>

      <p className="text-center text-[11px]">
        Want another AI connected?{" "}
        <button type="button" onClick={onSuggest} className="font-semibold text-dim underline hover:text-ink">
          Tell Data Driven
        </button>
      </p>
    </div>
  );
}
