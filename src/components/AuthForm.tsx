"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signInAction, signUpAction } from "@/app/auth/actions";
import { card, errorBox, inputClass, noticeBox, primaryButton } from "@/components/ui";

/** Sign-in and sign-up form. Signing up also asks for an Instagram handle. */
export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signingUp = mode === "sign-up";
  const [state, action, pending] = useActionState(signingUp ? signUpAction : signInAction, null);
  const typed = state && "values" in state ? state.values : undefined;
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const justReset = !signingUp && params.get("reset") === "1";
  const nextQuery = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form action={action} className={card}>
      <h1 className="font-festive text-3xl font-bold">{signingUp ? "Join the crew" : "Welcome back"}</h1>
      <p className="mt-1 text-sm text-dim">
        {signingUp
          ? "Your Instagram handle is how your Secret Santa will know who you are."
          : "Sign in to see your Secret Santa days and your match."}
      </p>

      <input type="hidden" name="next" value={next} />

      {signingUp && (
        <>
          <label className="mt-5 block text-sm font-medium">
            Name
            <input name="name" autoComplete="name" required defaultValue={typed?.name} className={inputClass} />
          </label>
          <label className="mt-4 block text-sm font-medium">
            Instagram handle
            <input
              name="instagram"
              required
              maxLength={100}
              defaultValue={typed?.instagram}
              placeholder="@boulder.bea"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className={inputClass}
            />
          </label>
        </>
      )}
      <label className="mt-4 block text-sm font-medium">
        Email
        <input name="email" type="email" autoComplete="email" required defaultValue={typed?.email} className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Password
        <input
          name="password"
          type="password"
          autoComplete={signingUp ? "new-password" : "current-password"}
          minLength={8}
          required
          className={inputClass}
        />
      </label>

      {!signingUp && (
        <p className="mt-2 text-right text-sm">
          <Link href={`/auth/forgot${nextQuery}`} className="font-semibold text-gift-ink hover:underline">
            Forgot password?
          </Link>
        </p>
      )}

      {justReset && !state && (
        <p role="status" className={`${noticeBox} mt-4`}>
          Your password has been changed. Sign in with the new one.
        </p>
      )}

      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={`${primaryButton} mt-6 w-full`}>
        {pending ? "Please wait…" : signingUp ? "Create account" : "Sign in"}
      </button>

      <p className="mt-4 text-center text-sm text-dim">
        {signingUp ? "Already have an account? " : "New here? "}
        <Link
          href={signingUp ? `/auth/sign-in${nextQuery}` : `/auth/sign-up${nextQuery}`}
          className="font-semibold text-gift-ink hover:underline"
        >
          {signingUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
