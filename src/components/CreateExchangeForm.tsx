"use client";

import { useActionState, useState } from "react";
import { createExchangeAction } from "@/app/actions";
import { GymPicker, type Place } from "@/components/GymPicker";
import { card, errorBox, inputClass, primaryButton } from "@/components/ui";

export function CreateExchangeForm() {
  const [state, action, pending] = useActionState(createExchangeAction, null);
  const typed = state && "values" in state ? state.values : undefined;
  const [city, setCity] = useState("");
  const [place, setPlace] = useState<Place>({ gym: "", address: "", lat: null, lng: null });

  return (
    <form action={action} className={card}>
      <label className="block text-sm font-medium">
        Name
        <input name="name" required maxLength={80} defaultValue={typed?.name} placeholder="Crag crew Christmas" className={inputClass} />
        <span className="mt-1 block text-xs font-normal text-muted">
          Just the crew&apos;s name. You&apos;ll pick the dates and times on the calendar next.
        </span>
      </label>
      <label className="mt-4 block text-sm font-medium">
        Budget <span className="font-normal text-muted">(optional)</span>
        <input name="budget" maxLength={40} defaultValue={typed?.budget} placeholder="£20" className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        City you climb in <span className="font-normal text-muted">(for gym gift card ideas)</span>
        <input
          name="city"
          maxLength={60}
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="London"
          className={inputClass}
        />
      </label>
      <div className="mt-4">
        <p className="text-sm font-medium">
          Gym <span className="font-normal text-muted">(every session starts here; you can change one later)</span>
        </p>
        <div className="mt-1">
          <GymPicker value={place} onChange={setPlace} city={city} />
        </div>
      </div>

      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={`${primaryButton} mt-5 w-full`}>
        {pending ? "Creating…" : "Create and pick days"}
      </button>
      <p className="mt-3 text-xs text-muted">
        Organizing doesn&apos;t sign you up: join a day yourself if you want a present too.
      </p>
    </form>
  );
}
