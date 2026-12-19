"use client";

import { useActionState, useState } from "react";
import { updateDayAction } from "@/app/actions";
import { GymPicker, type Place } from "@/components/GymPicker";
import { errorBox, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import type { KnownGym, SantaDay } from "@/lib/db";

/**
 * iPhone Safari gives time fields a fixed minimum width and its own look,
 * which pushed them out of a two-column row; this keeps them inside it.
 */
const timeInput = "block min-w-0 max-w-full appearance-none text-left [&::-webkit-date-and-time-value]:text-left";

/**
 * The organizer sets where and when a session happens. The gym starts as
 * the group's usual one (see GymPicker to change it). Both times are
 * required, so the app can stop anyone being in two sessions at once.
 */
export function DayDetailsForm({
  day,
  knownGyms,
  city,
  meIn,
}: {
  day: SantaDay;
  knownGyms: KnownGym[];
  city: string;
  /** Whether the organizer is already in this session. */
  meIn: boolean;
}) {
  const unset = !day.gym || !day.startTime || !day.endTime;
  const [open, setOpen] = useState(unset);
  const [place, setPlace] = useState<Place>({ gym: day.gym, address: day.address, lat: day.lat, lng: day.lng });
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
      <p className="text-sm font-semibold">Where?</p>
      <div className="mt-2">
        <GymPicker value={place} onChange={setPlace} knownGyms={knownGyms} city={city} />
      </div>

      <p className="mt-4 text-sm font-semibold">When?</p>
      <div className="mt-1 grid grid-cols-2 gap-3">
        <label className="block min-w-0 text-sm font-medium">
          From
          <input
            name="startTime"
            type="time"
            required
            defaultValue={typed?.startTime ?? day.startTime}
            className={`${inputClass} ${timeInput}`}
          />
        </label>
        <label className="block min-w-0 text-sm font-medium">
          Until
          <input
            name="endTime"
            type="time"
            required
            defaultValue={typed?.endTime ?? day.endTime}
            className={`${inputClass} ${timeInput}`}
          />
        </label>
      </div>

      {!meIn && !day.drawn && (
        <label className="mt-4 flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="imIn" defaultChecked={unset} className="h-4 w-4 accent-[#d81e3a]" />
          I&apos;m climbing in this session too (count me in the draw)
        </label>
      )}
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
