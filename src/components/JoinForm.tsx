"use client";

import { useActionState } from "react";
import { joinAction } from "@/app/actions";
import { errorBox, inputClass, noticeBox, primaryButton } from "@/components/ui";
import type { Participant } from "@/lib/db";

/** Opt in to a Secret Santa, or update your entry. */
export function JoinForm({
  code,
  me,
  defaultName,
  drawn,
}: {
  code: string;
  me: Participant | undefined;
  defaultName: string;
  drawn: boolean;
}) {
  const [state, action, pending] = useActionState(joinAction, null);
  // After an error, show what was typed rather than the saved entry.
  const typed = state && "values" in state ? state.values : undefined;

  return (
    <form action={action} className="mt-4">
      <input type="hidden" name="code" value={code} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Your name
          <input name="name" required maxLength={60} defaultValue={typed?.name ?? me?.name ?? defaultName} className={inputClass} />
        </label>
        <label className="block text-sm font-medium">
          Instagram handle
          <input
            name="instagram"
            required
            maxLength={100}
            defaultValue={typed?.instagram ?? (me ? `@${me.instagram}` : "")}
            placeholder="@boulder.bea"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={inputClass}
          />
        </label>
      </div>

      <label className="mt-4 block text-sm font-medium">
        Wishlist <span className="font-normal text-muted">(optional)</span>
        <textarea
          name="wishlist"
          rows={3}
          maxLength={1000}
          defaultValue={typed?.wishlist ?? me?.wishlist ?? ""}
          placeholder="Chalk bag, size 41 climbing socks, guidebook for Font… or “surprise me!”"
          className={inputClass}
        />
      </label>

      {me ? (
        <input type="hidden" name="consent" value="on" />
      ) : (
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            name="consent"
            required
            defaultChecked={typed?.consent === "on"}
            className="mt-0.5 size-4 accent-[var(--brand)]"
          />
          <span>I want to take part and agree to buy a present for whoever I&apos;m matched with.</span>
        </label>
      )}

      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {state.error}
        </p>
      )}
      {state && "notice" in state && (
        <p role="status" className={`${noticeBox} mt-4`}>
          {state.notice}
        </p>
      )}

      <button type="submit" disabled={pending} className={`${primaryButton} mt-4`}>
        {pending ? "Saving…" : me ? (drawn ? "Update wishlist" : "Save changes") : "I'm in 🎁"}
      </button>
    </form>
  );
}
