"use client";

import { useState, useTransition } from "react";
import { searchGymsAction, type GymResult } from "@/app/actions";
import { GymMap } from "@/components/GymMap";
import { inputClass, secondaryButton } from "@/components/ui";
import type { KnownGym } from "@/lib/db";

const chip = "rounded-full border border-line-strong px-3 py-1 text-sm hover:bg-fill";

export interface Place {
  gym: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

/**
 * Picks a gym: one the crew used before, one found on the map search, or
 * your own (name, address, and a pin dropped by tapping the map). Sends it
 * with the form as gym, address, lat and lng. Once a gym is picked it shows
 * just that gym and its map, with a link to change it.
 */
export function GymPicker({
  value,
  onChange,
  knownGyms = [],
  city,
}: {
  value: Place;
  onChange: (next: Place) => void;
  knownGyms?: KnownGym[];
  /** Where to search, e.g. "London". */
  city: string;
}) {
  const [editing, setEditing] = useState(!value.gym);
  const [ownGym, setOwnGym] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GymResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();

  function choose(next: Place) {
    onChange(next);
    setOwnGym(false);
    setResults(null);
    setQuery("");
    setEditing(false);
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

  const hidden = (
    <>
      <input type="hidden" name="gym" value={value.gym} />
      <input type="hidden" name="address" value={value.address} />
      <input type="hidden" name="lat" value={value.lat ?? ""} />
      <input type="hidden" name="lng" value={value.lng ?? ""} />
    </>
  );

  if (!editing && value.gym) {
    return (
      <div>
        {hidden}
        <div className="flex items-start justify-between gap-2 rounded-lg bg-pine-soft/40 px-3 py-2 text-sm">
          <p>
            📍 <span className="font-semibold">{value.gym}</span>
            {value.address && <span className="text-dim"> · {value.address}</span>}
          </p>
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 font-semibold text-gift-ink hover:underline">
            Change
          </button>
        </div>
        {value.lat !== null && value.lng !== null && (
          <GymMap lat={value.lat} lng={value.lng} label={value.gym} className="mt-2 h-36" />
        )}
      </div>
    );
  }

  return (
    <div>
      {hidden}
      {value.gym && !ownGym && (
        <p className="rounded-lg bg-pine-soft/40 px-3 py-2 text-sm">
          📍 <span className="font-semibold">{value.gym}</span>
          {value.address && <span className="text-dim"> · {value.address}</span>}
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
                className={`${chip} ${g.name === value.gym ? "border-brand bg-brand text-white" : ""}`}
              >
                {g.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {!ownGym ? (
        <>
          <div className="mt-2 flex gap-2">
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
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => {
                setOwnGym(true);
                setResults(null);
              }}
              className="text-sm font-semibold text-gift-ink hover:underline"
            >
              Can&apos;t find it? Add your own gym
            </button>
            {value.gym && (
              <button type="button" onClick={() => setEditing(false)} className="text-sm text-muted hover:underline">
                Keep {value.gym}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-2 space-y-3">
          <label className="block text-sm font-medium">
            Gym name
            <input
              value={value.gym}
              onChange={(event) => onChange({ ...value, gym: event.target.value })}
              maxLength={80}
              placeholder="e.g. Sam's garage wall"
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Address <span className="font-normal text-muted">(optional)</span>
            <input
              value={value.address}
              onChange={(event) => onChange({ ...value, address: event.target.value })}
              maxLength={160}
              placeholder="Street, area, postcode"
              className={inputClass}
            />
          </label>
          <GymMap
            lat={value.lat}
            lng={value.lng}
            label={value.gym}
            onPick={(lat, lng) => onChange({ ...value, lat, lng })}
            className="h-44"
          />
          <p className="text-xs text-muted">Tap the map to drop a pin where it is (optional).</p>
          <div className="flex gap-4">
            <button
              type="button"
              disabled={!value.gym.trim()}
              onClick={() => {
                setOwnGym(false);
                setEditing(false);
              }}
              className="text-sm font-semibold text-gift-ink hover:underline disabled:opacity-50"
            >
              Use this gym
            </button>
            <button type="button" onClick={() => setOwnGym(false)} className="text-sm text-muted hover:underline">
              ← Back to search
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
