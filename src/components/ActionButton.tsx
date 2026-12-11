"use client";

import { useState, useTransition, type ReactNode } from "react";
import {
  deleteExchangeAction,
  drawDayAction,
  joinDayAction,
  leaveDayAction,
  removeDayAction,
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

  return (
    <>
      <button
        type="button"
        disabled={disabled || pending}
        className={className}
        onClick={() => {
          if (confirmText && !window.confirm(confirmText)) return;
          setResult(null);
          startTransition(async () => setResult(await ACTIONS[action](target)));
        }}
      >
        {pending ? "Working…" : children}
      </button>
      {result && "error" in result && (
        <p role="alert" className={`${errorBox} mt-3 w-full`}>
          {result.error}
        </p>
      )}
    </>
  );
}
