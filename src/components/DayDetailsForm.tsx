"use client";

import { useActionState, useState, useTransition } from "react";
import { searchGymsAction, updateDayAction, type GymResult } from "@/app/actions";
import { GymMap } from "@/components/GymMap";
import { errorBox, inputClass, primaryButton, secondaryButton } from "@/components/ui";
import type { KnownGym, SantaDay } from "@/lib/db";

/**
 * iPhone Safari gives time fields a fixed minimum width and its own look,
 * which pushed them out of a two-column row; this keeps them inside it.
 */
const timeInput = "block min-w-0 max-w-full appearance-none text-left [&::-webkit-date-and-time-value]:text-left";

const chip = "rounded-full border border-line-strong px-3 py-1 text-sm hover:bg-fill";

interface Place {
  gym: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

/**
 * The organizer sets where and when a session happens: a gym the crew used
 * before, one found on the map search, or their own (name, address, and a
 * pin dropped by tapping the map). Both times are required, so the app can
 * stop anyone being in two sessions at once.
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
  const [ownGym, setOwnGym] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GymResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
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

  function choose(next: Place) {
    setPlace(next);
    setOwnGym(false);
    setResults(null);
    setQuery("");
  }

  function search() {
    setSearchError(null);
    startSearch(async () => {
      const found = await searchGymsAction(query, city);
      if ("error" in found) {
        setSearchError(found.error);
        setResults(null);
      } else {
        setResults(found.results);
        if (found.results.length === 0) setSearchError("Nothing found. Try another name, or add the gym yourself.");
      }
    });
  }

  return (
    <form action={action} className="rounded-xl border border-line-strong bg-fill/40 p-3">
      <input type="hidden" name="gym" value={place.gym} />
      <input type="hidden" name="address" value={place.address} />
      <input type="hidden" name="lat" value={place.lat ?? ""} />
      <input type="hidden" name="lng" value={place.lng ?? ""} />

      <p className="text-sm font-semibold">Where?</p>
      {place.gym && !ownGym && (
        <p className="mt-2 rounded-lg bg-pine-soft/40 px-3 py-2 text-sm">
          📍 <span className="font-semibold">{place.gym}</span>
          {place.address && <span className="text-dim"> · {place.address}</span>}
        </p>
      )}

      {knownGyms.length > 0 && !ownGym && (
        <div className="mt-2">
          <p className="text-xs text-muted">Your crew&apos;s gyms</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {knownGyms.map((g) => (
              <button
                key={g.name}
                type="button"
                onClick={() => choose({ gym: g.name, address: g.address, lat: g.lat, lng: g.lng })}
                className={`${chip} ${g.name === place.gym ? "border-brand bg-brand text-white" : ""}`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!ownGym ? (
        <>
          <div className="mt-3 flex gap-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  search();
                }
              }}
              placeholder="Search the map, e.g. Castle climbing"
              aria-label="Search for a gym on the map"
              className={`${inputClass} mt-0`}
            />
            <button type="button" onClick={search} disabled={searching} className={`${secondaryButton} shrink-0`}>
              {searching ? "…" : "Search"}
            </button>
          </div>
          {searchError && <p className="mt-2 text-sm text-muted">{searchError}</p>}
          {results && results.length > 0 && (
            <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto">
              {results.map((r) => (
                <li key={`${r.lat},${r.lng}`}>
                  <button
                    type="button"
                    onClick={() => choose({ gym: r.name, address: r.address, lat: r.lat, lng: r.lng })}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-fill"
                  >
                    <span className="font-semibold">{r.name}</span>
                    <span className="block text-xs text-muted">{r.address}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => {
              setOwnGym(true);
              setResults(null);
            }}
            className="mt-2 text-sm font-semibold text-gift-ink hover:underline"
          >
            Can&apos;t find it? Add your own gym
          </button>
        </>
      ) : (
        <div className="mt-2 space-y-3">
          <label className="block text-sm font-medium">
            Gym name
            <input
              value={place.gym}
              onChange={(event) => setPlace((p) => ({ ...p, gym: event.target.value }))}
              maxLength={80}
              placeholder="e.g. Sam's garage wall"
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Address <span className="font-normal text-muted">(optional)</span>
            <input
              value={place.address}
              onChange={(event) => setPlace((p) => ({ ...p, address: event.target.value }))}
              maxLength={160}
              placeholder="Street, area, postcode"
              className={inputClass}
            />
          </label>
          <p className="text-xs text-muted">Tap the map to drop a pin where it is (optional).</p>
          <button type="button" onClick={() => setOwnGym(false)} className="text-sm font-semibold text-gift-ink hover:underline">
            ← Back to search
          </button>
        </div>
      )}

      <div className="mt-3">
        <GymMap
          lat={place.lat}
          lng={place.lng}
          label={place.gym}
          onPick={(lat, lng) => setPlace((p) => ({ ...p, lat, lng }))}
          className="h-44"
        />
        <p className="mt-1 text-xs text-muted">Tap the map to move the pin.</p>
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
