"use client";

import { useActionState } from "react";
import { updateCityAction } from "@/app/actions";
import { errorBox, inputClass, secondaryButton } from "@/components/ui";

/** The organizer sets where the group climbs, so gift ideas include local gym gift cards. */
export function CityForm({ code, city }: { code: string; city: string }) {
  const [state, action, pending] = useActionState(updateCityAction.bind(null, code), null);
  const typed = state && "values" in state ? state.values : undefined;

  return (
    <form action={action} className="mt-5 border-t border-line pt-4">
      <label className="block text-sm font-medium">
        City you climb in <span className="font-normal text-muted">(for gym gift card ideas)</span>
        <div className="mt-1.5 flex gap-2">
          <input
            name="city"
            maxLength={60}
            defaultValue={typed?.city ?? city}
            placeholder="London"
            className={`${inputClass} mt-0`}
          />
          <button type="submit" disabled={pending} className={`${secondaryButton} shrink-0`}>
            {pending ? "Saving…" : state && "notice" in state ? "Saved" : "Save"}
          </button>
        </div>
      </label>
      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-2`}>
          {state.error}
        </p>
      )}
    </form>
  );
}
