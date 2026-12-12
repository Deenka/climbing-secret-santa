"use client";

import { useSyncExternalStore } from "react";

/**
 * Goat settings remembered in this browser: whether the visitor hid the goat,
 * whether they muted it, and whether it talks in a male or a female voice.
 */

const EVENT = "goat-setting-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, on: boolean) {
  try {
    if (on) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  window.dispatchEvent(new Event(EVENT));
}

const HIDDEN = "goat-hidden";
const MUTED = "goat-muted";

export function useGoatHidden(): boolean {
  return useSyncExternalStore(subscribe, () => readFlag(HIDDEN), () => false);
}

export function setGoatHidden(hidden: boolean) {
  writeFlag(HIDDEN, hidden);
}

export function useGoatMuted(): boolean {
  return useSyncExternalStore(subscribe, () => readFlag(MUTED), () => false);
}

export function setGoatMuted(muted: boolean) {
  writeFlag(MUTED, muted);
}

export function isGoatMuted(): boolean {
  return readFlag(MUTED);
}

const FEMALE = "goat-voice-female";

export type GoatVoice = "male" | "female";

export function useGoatVoice(): GoatVoice {
  return useSyncExternalStore(subscribe, () => (readFlag(FEMALE) ? "female" : "male"), () => "male");
}

export function setGoatVoice(voice: GoatVoice) {
  writeFlag(FEMALE, voice === "female");
}

export function getGoatVoice(): GoatVoice {
  return readFlag(FEMALE) ? "female" : "male";
}
