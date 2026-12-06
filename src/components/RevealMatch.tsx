"use client";

import { useState } from "react";
import { InstagramLink } from "@/components/InstagramLink";
import type { Participant } from "@/lib/db";

/** Your match, hidden until you tap, so nobody reads it over your shoulder. */
export function RevealMatch({ recipient, budget }: { recipient: Participant; budget: string }) {
  const [shown, setShown] = useState(false);

  if (!shown) {
    return (
      <button
        type="button"
        onClick={() => setShown(true)}
        className="w-full rounded-xl border-2 border-dashed border-gift/50 bg-gift-soft px-5 py-8 text-center hover:border-gift"
      >
        <span className="text-4xl" aria-hidden>
          🎁
        </span>
        <span className="mt-2 block text-lg font-semibold text-gift-ink">Names are drawn! Tap to see who you&apos;re buying for</span>
        <span className="mt-1 block text-sm text-dim">Make sure nobody&apos;s looking at your screen.</span>
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-gift/40 bg-gift-soft px-5 py-6">
      <p className="text-sm font-medium text-gift-ink">You&apos;re the Secret Santa for</p>
      <p className="mt-1 text-2xl font-semibold">{recipient.name}</p>
      <InstagramLink handle={recipient.instagram} className="text-lg" />
      <div className="mt-4">
        <p className="text-sm font-medium text-dim">Their wishlist</p>
        <p className="mt-1 whitespace-pre-wrap">{recipient.wishlist || "Nothing yet. Check back later, or surprise them!"}</p>
      </div>
      {budget && <p className="mt-4 text-sm text-dim">Budget: {budget}</p>}
      <button type="button" onClick={() => setShown(false)} className="mt-4 text-sm font-semibold text-gift-ink hover:underline">
        Hide
      </button>
    </div>
  );
}
