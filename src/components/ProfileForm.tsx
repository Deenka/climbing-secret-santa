"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/app/actions";
import { card, errorBox, inputClass, noticeBox, primaryButton } from "@/components/ui";
import type { Profile } from "@/lib/db";

export function ProfileForm({ profile, defaultName, next }: { profile?: Profile; defaultName: string; next: string }) {
  const [state, action, pending] = useActionState(saveProfileAction, null);
  // After an error, show what was typed rather than the saved profile.
  const typed = state && "values" in state ? state.values : undefined;

  return (
    <form action={action} className={card}>
      <input type="hidden" name="next" value={next} />
      <label className="block text-sm font-medium">
        Name
        <input name="name" required maxLength={60} defaultValue={typed?.name ?? profile?.name ?? defaultName} className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Instagram handle
        <input
          name="instagram"
          required
          maxLength={100}
          defaultValue={typed?.instagram ?? (profile ? `@${profile.instagram}` : "")}
          placeholder="@boulder.bea"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={inputClass}
        />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Wishlist <span className="font-normal text-muted">(optional)</span>
        <textarea
          name="wishlist"
          rows={4}
          maxLength={1000}
          defaultValue={typed?.wishlist ?? profile?.wishlist ?? ""}
          placeholder="Chalk bag, size 41 climbing socks, guidebook for Font… or “surprise me!”"
          className={inputClass}
        />
      </label>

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

      <button type="submit" disabled={pending} className={`${primaryButton} mt-5 w-full`}>
        {pending ? "Saving…" : profile ? "Save" : "Continue"}
      </button>
    </form>
  );
}
