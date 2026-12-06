"use client";

import { useSearchParams } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { resendCodeAction, verifyEmailAction, type AuthFormState } from "@/app/auth/actions";

/** Asks for the code Neon Auth emailed, to confirm the visitor owns the address. */
export function VerifyForm() {
  const [state, action, pending] = useActionState(verifyEmailAction, null);
  const [resent, setResent] = useState<AuthFormState>(null);
  const [resending, startResending] = useTransition();
  const next = useSearchParams().get("next") ?? "";

  // Show whichever message is newest: the last verify attempt or the last resend.
  const message = resent ?? state;

  return (
    <form
      action={(formData) => {
        setResent(null);
        action(formData);
      }}
      className="rounded-xl border border-line bg-surface p-6 shadow-sm"
    >
      <h1 className="text-xl font-semibold tracking-tight">Check your email</h1>
      <p className="mt-1 text-sm text-dim">
        We&apos;ve sent a verification code to your email address. Enter it here to finish signing in.
        It can take a minute to arrive; check your spam folder too.
      </p>

      <input type="hidden" name="next" value={next} />

      <label className="mt-5 block text-sm font-medium">
        Verification code
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          className="mt-1.5 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-center text-xl tracking-[0.3em] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>

      {message && "error" in message && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {message.error}
        </p>
      )}
      {message && "notice" in message && (
        <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-ink">
          {message.notice}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "Checking…" : "Verify and continue"}
      </button>

      <p className="mt-4 text-center text-sm text-dim">
        Didn&apos;t get it?{" "}
        <button
          type="button"
          disabled={resending}
          onClick={() => startResending(async () => setResent(await resendCodeAction()))}
          className="font-semibold text-brand-ink hover:underline disabled:opacity-60"
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
      </p>
    </form>
  );
}
