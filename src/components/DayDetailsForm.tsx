"use client";

import { useActionState, useState } from "react";
import { updateDayAction } from "@/app/actions";
import { errorBox, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import type { SantaDay } from "@/lib/db";

/**
 * iPhone Safari gives time fields a fixed minimum width and its own look,
 * which pushed them out of a two-column row; this keeps them inside it.
 */
const timeInput = "block min-w-0 max-w-full appearance-none text-left [&::-webkit-date-and-time-value]:text-left";

/** The organizer sets where and when the crew climbs on one Santa day. */
export function DayDetailsForm({ day, gyms }: { day: SantaDay; gyms: string[] }) {
  const unset = !day.gym && !day.startTime;
  const [open, setOpen] = useState(unset);
  const [state, action, pending] = useActionState(
    async (previous: Awaited<ReturnType<typeof updateDayAction>>, formData: FormData) => {
      const result = await updateDayAction(day.id, previous, formData);
      if (result && "notice" in result) setOpen(false);
      return result;
    },
    null,
  );
  const typed = state && "values" in state ? state.values : undefined;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-gift-ink hover:underline">
        ✏️ Change gym or time
      </button>
    );
  }

  return (
    <form action={action} className="rounded-xl border border-line-strong bg-fill/40 p-3">
      <p className="text-sm font-semibold">Where and when?</p>
      <label className="mt-2 block text-sm font-medium">
        Gym
        <input
          name="gym"
          maxLength={80}
          list={`gyms-${day.id}`}
          defaultValue={typed?.gym ?? day.gym}
          placeholder="Pick or type a gym"
          className={inputClass}
        />
        <datalist id={`gyms-${day.id}`}>
          {gyms.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
      </label>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-sm font-medium">
          From
          <input name="startTime" type="time" defaultValue={typed?.startTime ?? day.startTime} className={`${inputClass} ${timeInput}`} />
        </label>
        <label className="block min-w-0 text-sm font-medium">
          Until <span className="font-normal text-muted">(optional)</span>
          <input name="endTime" type="time" defaultValue={typed?.endTime ?? day.endTime} className={`${inputClass} ${timeInput}`} />
        </label>
      </div>
      {state && "error" in state && (
        <p role="alert" className={`${errorBox} mt-3`}>
          {state.error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? "Saving…" : "Save"}
        </button>
        {!unset && (
          <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
