"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { requestResetAction, resendResetCodeAction, resetPasswordAction, type AuthFormState } from "@/app/auth/actions";
import { card, errorBox, inputClass, noticeBox, primaryButton } from "@/components/ui";

/** Step 1 of "Forgot password?": ask for the email to send a code to. */
export function ForgotForm() {
  const [state, action, pending] = useActionState(requestResetAction, null);
  const typed = state && "values" in state ? state.values : undefined;
  const next = useSearchParams().get("next") ?? "";
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className={card}>
      <h1 className="font-festive text-3xl font-bold">Forgot your password?</h1>
      <p className="mt-1 text-sm text-dim">Enter the email you signed up with and we&apos;ll send you a code to set a new one.</p>
      <input type="hidden" name="next" value={next} />
      <label className="mt-5 block text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="email" required autoFocus defaultValue={typed?.email} className={inputClass} />
      </label>
      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${primaryButton} mt-6 w-full`}>
        {pending ? "Sending…" : "Send me a code"}
      </button>
      <p className="mt-4 text-center text-sm text-dim">
        Remembered it?{" "}
        <Link href={`/auth/sign-in${nextQuery}`} className="font-semibold text-gift-ink hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

/** Step 2: the emailed code and the new password. */
export function ResetForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  const [resent, setResent] = useState<AuthFormState>(null);
  const [resending, startResending] = useTransition();
  const next = useSearchParams().get("next") ?? "";
  const message = resent ?? state;

  return (
    <form
      action={(formData) => {
        setResent(null);
        action(formData);
      }}
      className={card}
    >
      <h1 className="font-festive text-3xl font-bold">Set a new password</h1>
      <p className="mt-1 text-sm text-dim">
        If that email has an account, we&apos;ve sent it a code. It can take a minute to arrive; check your spam folder too.
      </p>
      <input type="hidden" name="next" value={next} />
      <label className="mt-5 block text-sm font-medium">
        Code from the email
        <input
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          className={`${inputClass} text-center text-xl tracking-[0.3em]`}
        />
      </label>
      <label className="mt-4 block text-sm font-medium">
        New password <span className="font-normal text-muted">(at least 8 characters)</span>
        <input name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </label>
      {message && "error" in message && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {message.error}
        </p>
      )}
      {message && "notice" in message && (
        <p role="status" className={`${noticeBox} mt-4`}>
          {message.notice}
        </p>
      )}
      <button type="submit" disabled={pending} className={`${primaryButton} mt-6 w-full`}>
        {pending ? "Saving…" : "Save and sign in"}
      </button>
      <p className="mt-4 text-center text-sm text-dim">
        Didn&apos;t get it?{" "}
        <button
          type="button"
          disabled={resending}
          onClick={() => startResending(async () => setResent(await resendResetCodeAction()))}
          className="font-semibold text-gift-ink hover:underline disabled:opacity-60"
        >
          {resending ? "Sending…" : "Send a new code"}
        </button>
      </p>
    </form>
  );
}
