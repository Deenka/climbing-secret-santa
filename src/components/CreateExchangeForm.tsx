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
        <input name="name" required maxLength={80} defaultValue={typed?.name} placeholder="Crag crew 2026" className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Budget <span className="font-normal text-muted">(optional)</span>
        <input name="budget" maxLength={40} defaultValue={typed?.budget} placeholder="£20" className={inputClass} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Gift swap date <span className="font-normal text-muted">(optional)</span>
        <input name="date" type="date" defaultValue={typed?.date} className={inputClass} />
      </label>

      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-4`}>
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={`${primaryButton} mt-5 w-full`}>
        {pending ? "Creating…" : "Create and get invite link"}
      </button>
    </form>
  );
}
