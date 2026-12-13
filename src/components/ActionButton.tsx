"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  deleteExchangeAction,
  drawDayAction,
  joinDayAction,
  leaveDayAction,
  removeDayAction,
  switchDayAction,
  resetDayAction,
  type FormState,
} from "@/app/actions";
import { errorBox } from "@/components/ui";

const ACTIONS = {
  join: joinDayAction,
  leave: leaveDayAction,
  draw: drawDayAction,
  reset: resetDayAction,
  removeDay: removeDayAction,
  switch: switchDayAction,
  deleteExchange: deleteExchangeAction,
} satisfies Record<string, (target: string) => Promise<FormState>>;

/**
 * A button that runs one action on a day (or, for deleteExchange, on an
 * invite code), after the visitor confirms it if `confirmText` is given.
 */
export function ActionButton({
  action,
  target,
  confirmText,
  disabled,
  className,
  children,
}: {
  action: keyof typeof ACTIONS;
  target: string;
  confirmText?: string;
  disabled?: boolean;
  className: string;
  children: ReactNode;
}) {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<FormState>(null);
  // Asked on the page itself, not with window.confirm: some browsers (and
  // in-app browsers) block those dialogs, which silently cancelled the action.
  const [asking, setAsking] = useState(false);

  function run() {
    setAsking(false);
    setResult(null);
    startTransition(async () => setResult(await ACTIONS[action](target)));
  }

  return (
    <>
      {asking ? (
        <span role="group" aria-label="Confirm" className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-line-strong bg-fill/60 p-3 text-sm">
          <span className="w-full">{confirmText}</span>
          <button type="button" onClick={run} className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-white">
            Yes
          </button>
          <button type="button" onClick={() => setAsking(false)} className="rounded-lg border border-line-strong px-3 py-1.5 font-semibold">
            Cancel
          </button>
        </span>
      ) : (
        <button
          type="button"
          disabled={disabled || pending}
          className={className}
          onClick={() => (confirmText ? setAsking(true) : run())}
        >
          {pending ? "Working…" : children}
        </button>
      )}
      {result && "error" in result && (
        <p role="alert" className={`${errorBox} mt-3 w-full`}>
          {result.error}
        </p>
      )}
    </>
  );
}
