"use client";

import { useSyncExternalStore } from "react";

/** Whether the visitor hid the goat. Remembered in this browser. */

const KEY = "goat-hidden";
const EVENT = "goat-hidden-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export function useGoatHidden(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}

export function setGoatHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  window.dispatchEvent(new Event(EVENT));
}
