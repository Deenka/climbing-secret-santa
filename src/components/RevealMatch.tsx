"use client";

import { useState, type ReactNode } from "react";
import { InstagramLink } from "@/components/InstagramLink";
import { formatBudget } from "@/components/ui";
import type { Profile } from "@/lib/db";
import { CLIMBING_STYLES, LEVELS } from "@/lib/gifts/catalog";

/** Your match, hidden until you tap, so nobody reads it over your shoulder. */
export function RevealMatch({
  recipient,
  budget,
  wishlist,
  children,
}: {
  recipient: Profile;
  budget: string;
  /** The wishlist with "I'll get this" buttons; plain text when not given. */
  wishlist?: ReactNode;
  children?: ReactNode;
}) {
  const [shown, setShown] = useState(false);

  if (!shown) {
    return (
      <button
        type="button"
        onClick={() => setShown(true)}
        className="present w-full rounded-2xl border-2 border-dashed border-gift/60 px-5 py-7 text-center hover:border-gift"
      >
        <span className="block text-5xl" aria-hidden>
          🎁
        </span>
        <span className="mt-2 block text-lg font-semibold text-gift-ink">Tap to unwrap who you&apos;re buying for</span>
        <span className="mt-1 block text-sm text-dim">Make sure nobody&apos;s peeking at your screen.</span>
      </button>
    );
  }

  return (
    <div className="present-open rounded-2xl border border-gift/50 px-5 py-6">
      <p className="text-sm font-medium text-gift-ink">🎅 You&apos;re the Secret Santa for</p>
      <p className="font-festive mt-1 text-4xl font-bold">{recipient.name}</p>
      {recipient.instagram && (
        <p className="mt-1">
          <InstagramLink handle={recipient.instagram} className="text-lg" />
          <span className="block text-xs text-muted">Peek at their posts for gift clues, but don&apos;t give yourself away!</span>
        </p>
      )}
      {recipient.about && (
        <div className="mt-4">
          <p className="text-sm font-medium text-dim">About them</p>
          <p className="mt-1 whitespace-pre-wrap">{recipient.about}</p>
        </div>
      )}
      <div className="mt-4">
        <p className="text-sm font-medium text-dim">Their wishlist</p>
        {wishlist ?? <p className="mt-1 whitespace-pre-wrap">{recipient.wishlist || "Nothing yet. Check back later, or surprise them!"}</p>}
      </div>
      {recipient.hasAlready && (
        <div className="mt-4">
          <p className="text-sm font-medium text-dim">Already has / doesn&apos;t want</p>
          <p className="mt-1 whitespace-pre-wrap">{recipient.hasAlready}</p>
        </div>
      )}
      {(recipient.styles.length > 0 || recipient.level) && (
        <p className="mt-3 text-sm text-dim">
          🧗{" "}
          {[
            recipient.styles.map((id) => CLIMBING_STYLES.find((style) => style.id === id)?.label ?? id).join(", "),
            LEVELS.find((level) => level.id === recipient.level)?.label,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {budget && <p className="mt-4 text-sm text-dim">Budget: {formatBudget(budget)}</p>}
      {children}
      <button type="button" onClick={() => setShown(false)} className="mt-4 text-sm font-semibold text-gift-ink hover:underline">
        Hide
      </button>
    </div>
  );
}
