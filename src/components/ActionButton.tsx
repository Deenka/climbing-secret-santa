"use client";

import { useState, useTransition, type ReactNode } from "react";
import { deleteExchangeAction, drawAction, leaveAction, resetDrawAction, type FormState } from "@/app/actions";
import { errorBox } from "@/components/ui";

const ACTIONS = {
  draw: drawAction,
  reset: resetDrawAction,
  leave: leaveAction,
  delete: deleteExchangeAction,
} satisfies Record<string, (code: string) => Promise<FormState>>;

/** A button that runs one exchange action after the visitor confirms it. */
export function ActionButton({
  action,
  code,
  confirmText,
  disabled,
  className,
  children,
}: {
  action: keyof typeof ACTIONS;
  code: string;
  confirmText: string;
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
          if (!window.confirm(confirmText)) return;
          setResult(null);
          startTransition(async () => setResult(await ACTIONS[action](code)));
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
