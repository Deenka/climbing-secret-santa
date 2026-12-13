"use client";

import { useActionState } from "react";
import { createExchangeAction } from "@/app/actions";
import { card, errorBox, inputClass, primaryButton } from "@/components/ui";

export function CreateExchangeForm() {
  const [state, action, pending] = useActionState(createExchangeAction, null);
  const typed = state && "values" in state ? state.values : undefined;

  return (
    <form action={action} className={card}>
      <label className="block text-sm font-medium">
        Name
        <input name="name" required maxLength={80} defaultValue={typed?.name} placeholder="Crag crew Christmas" className={inputClass} />
        <span className="mt-1 block text-xs font-normal text-muted">
          Just the crew&apos;s name. You&apos;ll pick dates, gyms and times on the calendar next.
        </span>
      </label>
      <label className="mt-4 block text-sm font-medium">
        Budget <span className="font-normal text-muted">(optional)</span>
        <input name="budget" maxLength={40} defaultValue={typed?.budget} placeholder="£20" className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        City you climb in <span className="font-normal text-muted">(for gym gift card ideas)</span>
        <input name="city" maxLength={60} defaultValue={typed?.city} placeholder="London" className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Usual gym <span className="font-normal text-muted">(optional, each day can have its own)</span>
        <input name="gym" maxLength={80} defaultValue={typed?.gym} placeholder="The Castle Climbing Centre" className={inputClass} />
      </label>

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
