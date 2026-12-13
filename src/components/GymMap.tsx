"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";

/** Centre of the map when there's no pin yet. London, where the crew climbs. */
const FALLBACK: [number, number] = [51.5072, -0.1276];

/**
 * A small map with the gym's pin. With `onPick`, tapping the map moves the
 * pin there, for gyms the search can't find. Free OpenStreetMap tiles.
 */
export function GymMap({
  lat,
  lng,
  label,
  onPick,
  className = "h-48",
}: {
  lat: number | null;
  lng: number | null;
  label?: string;
  onPick?: (lat: number, lng: number) => void;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);

  // Leaflet needs the browser, so it is loaded only once the map is on screen.
  useEffect(() => {
    let cancelled = false;
    let created: LeafletMap | null = null;
    import("leaflet").then((L) => {
      if (cancelled || !box.current) return;
      created = L.map(box.current, {
        zoomControl: Boolean(pick.current),
        scrollWheelZoom: false,
        attributionControl: true,
      }).setView(FALLBACK, 11);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(created);
      created.on("click", (event) => pick.current?.(event.latlng.lat, event.latlng.lng));
      map.current = created;
    });
    return () => {
      cancelled = true;
      created?.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  // Move the pin (and the view) whenever the position changes.
  useEffect(() => {
    function place() {
      const m = map.current;
      if (!m) return;
      import("leaflet").then((L) => {
        if (lat === null || lng === null) {
          marker.current?.remove();
          marker.current = null;
          return;
        }
        const icon = L.divIcon({ className: "gym-pin", html: "📍", iconSize: [28, 28], iconAnchor: [14, 26] });
        if (marker.current) marker.current.setLatLng([lat, lng]);
        else marker.current = L.marker([lat, lng], { icon, title: label }).addTo(m);
        m.setView([lat, lng], Math.max(m.getZoom(), 15));
      });
    }
    place();
    const m = map.current;
    if (!m) {
      const timer = setInterval(() => {
        if (map.current) {
          clearInterval(timer);
          place();
        }
      }, 100);
      return () => clearInterval(timer);
    }
  }, [lat, lng, label]);

  return (
    <div
      ref={box}
      className={`${className} isolate w-full overflow-hidden rounded-xl border border-line-strong ${onPick ? "cursor-crosshair" : ""}`}
      role="img"
      aria-label={label ? `Map showing ${label}` : "Map"}
    />
  );
}
