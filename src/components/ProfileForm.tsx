"use client";

import { useActionState } from "react";
import { saveProfileAction } from "@/app/actions";
import { card, errorBox, inputClass, noticeBox, primaryButton } from "@/components/ui";
import type { Profile } from "@/lib/db";
import { CLIMBING_STYLES, LEVELS } from "@/lib/gifts/catalog";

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
          placeholder={"Chalk bag\nSize 41 climbing socks\nGuidebook for Font\n…or “surprise me!”"}
          className={inputClass}
        />
        <span className="mt-1 block text-xs font-normal text-muted">
          One wish per line. Your Santa can mark one as “I&apos;ll get this” so nobody buys it twice; you won&apos;t see which.
        </span>
      </label>

      <fieldset className="mt-5">
        <legend className="text-sm font-medium">
          What do you climb? <span className="font-normal text-muted">(helps your Santa pick a gift)</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CLIMBING_STYLES.map((style) => (
            <label
              key={style.id}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-fill/40 px-3 py-1.5 text-sm has-[:checked]:border-gift has-[:checked]:bg-gift-soft has-[:checked]:text-gift-ink"
            >
              <input
                type="checkbox"
                name="styles"
                value={style.id}
                defaultChecked={typed ? (typed.styles ?? "").split(",").includes(style.id) : profile?.styles.includes(style.id)}
                className="accent-[var(--color-gift)]"
              />
              {style.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 block text-sm font-medium">
        How much do you climb? <span className="font-normal text-muted">(optional)</span>
        <select name="level" defaultValue={typed?.level ?? profile?.level ?? ""} className={inputClass}>
          <option value="">Rather not say</option>
          {LEVELS.map((level) => (
            <option key={level.id} value={level.id}>
              {level.label}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-sm font-medium">
        Already have / don&apos;t want <span className="font-normal text-muted">(optional)</span>
        <input
          name="hasAlready"
          maxLength={500}
          defaultValue={typed?.hasAlready ?? profile?.hasAlready ?? ""}
          placeholder="Got a hangboard and brushes; no more chalk bags please"
          className={inputClass}
        />
      </label>
      <label className="mt-4 block text-sm font-medium">
        About me, for my Secret Santa <span className="font-normal text-muted">(optional)</span>
        <textarea
          name="about"
          rows={3}
          maxLength={1000}
          defaultValue={typed?.about ?? profile?.about ?? ""}
          placeholder="Shoe size 41, T-shirt M. Projecting a V5 at the Castle. Love dark chocolate, no nuts please."
          className={inputClass}
        />
        <span className="mt-1 block text-xs font-normal text-muted">
          Only the person who draws you sees this, after the draw.
        </span>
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
