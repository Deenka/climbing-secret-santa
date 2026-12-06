"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signInAction, signUpAction } from "@/app/auth/actions";

const input =
  "mt-1.5 w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

/** Email-and-password form used by both the sign-in and sign-up pages. */
export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signingUp = mode === "sign-up";
  const [state, action, pending] = useActionState(signingUp ? signUpAction : signInAction, null);
  const next = useSearchParams().get("next") ?? "";
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className="rounded-xl border border-line bg-surface p-6 shadow-sm">
      <h1 className="text-xl font-semibold tracking-tight">{signingUp ? "Create an account" : "Sign in"}</h1>
      <p className="mt-1 text-sm text-dim">
        {signingUp
          ? "Create an account to join your crew’s Secret Santa."
          : "Sign in to see your Secret Santa groups and match."}
      </p>

      <input type="hidden" name="next" value={next} />

      {signingUp && (
        <label className="mt-5 block text-sm font-medium">
          Name
          <input name="name" autoComplete="name" required className={input} />
        </label>
      )}
      <label className="mt-4 block text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="email" required className={input} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          autoComplete={signingUp ? "new-password" : "current-password"}
          minLength={8}
          required
          className={input}
        />
      </label>

      {state && "error" in state && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-6 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {pending ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
      </button>

      <p className="mt-4 text-center text-sm text-dim">
        {signingUp ? "Already have an account? " : "New here? "}
        <Link
          href={signingUp ? `/auth/sign-in${nextQuery}` : `/auth/sign-up${nextQuery}`}
          className="font-semibold text-brand-ink hover:underline"
        >
          {signingUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
