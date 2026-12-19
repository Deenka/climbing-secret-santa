"use client";

import { useActionState, useState } from "react";
import { updateExchangeAction } from "@/app/actions";
import { GymPicker, type Place } from "@/components/GymPicker";
import { errorBox, inputClass, secondaryButton } from "@/components/ui";
import type { KnownGym } from "@/lib/db";

/**
 * The organizer's group settings: its name, budget, city and usual gym.
 * Dates, gyms and times for each climb go on the Santa days instead.
 */
export function GroupDetailsForm({
  code,
  name,
  budget,
  city,
  gym,
  knownGyms,
}: {
  code: string;
  name: string;
  budget: string;
  city: string;
  /** The usual gym, with its address and pin. */
  gym: Place;
  knownGyms: KnownGym[];
}) {
  const [place, setPlace] = useState<Place>(gym);
  const [cityValue, setCityValue] = useState(city);
  const [state, action, pending] = useActionState(updateExchangeAction.bind(null, code), null);
  const typed = state && "values" in state ? state.values : undefined;

  return (
    <details className="mt-5 border-t border-line pt-4">
      <summary className="cursor-pointer text-sm font-semibold">✏️ Group details: name, budget, city, usual gym</summary>
      <form action={action} className="mt-3 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium sm:col-span-2">
          Name
          <input name="name" required maxLength={80} defaultValue={typed?.name ?? name} className={inputClass} />
          <span className="mt-1 block text-xs font-normal text-muted">
            Just the crew&apos;s name. Each Santa day has its own date, gym and time.
          </span>
        </label>
        <label className="block text-sm font-medium">
          Budget <span className="font-normal text-muted">(optional)</span>
          <input name="budget" maxLength={40} defaultValue={typed?.budget ?? budget} placeholder="£20" className={inputClass} />
        </label>
        <label className="block text-sm font-medium">
          City <span className="font-normal text-muted">(for gift card ideas)</span>
          <input
            name="city"
            maxLength={60}
            value={cityValue}
            onChange={(event) => setCityValue(event.target.value)}
            placeholder="London"
            className={inputClass}
          />
        </label>
        <div className="sm:col-span-2">
          <p className="text-sm font-medium">
            Usual gym <span className="font-normal text-muted">(new sessions start here)</span>
          </p>
          <div className="mt-1">
            <GymPicker value={place} onChange={setPlace} knownGyms={knownGyms} city={cityValue} />
          </div>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={pending} className={secondaryButton}>
            {pending ? "Saving…" : "Save"}
          </button>
          {state && "notice" in state && <span role="status" className="text-sm text-pine-ink">✓ Saved</span>}
        </div>
        {state && "error" in state && (
          <p role="alert" className={`${errorBox} sm:col-span-2`}>
            {state.error}
          </p>
        )}
      </form>
    </details>
  );
}
