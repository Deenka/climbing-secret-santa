"use client";

import { useSyncExternalStore } from "react";

/**
 * The visitor's own Anthropic API key, kept only in this browser. By default
 * it lives in sessionStorage (gone when the tab closes); "remember" keeps it
 * in localStorage on this device. It is never sent to this app's server:
 * the chat calls Anthropic straight from the browser.
 */

const KEY = "goat-anthropic-key";
const EVENT = "goat-ai-key-change";

function read(): string {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useAiKey(): string {
  return useSyncExternalStore(subscribe, read, () => "");
}

export function looksLikeAnthropicKey(value: string): boolean {
  return /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(value.trim());
}

export function saveAiKey(value: string, remember: boolean) {
  try {
    forgetAiKey(false);
    (remember ? localStorage : sessionStorage).setItem(KEY, value.trim());
  } catch {
    // Storage blocked: nothing we can keep.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function forgetAiKey(notify = true) {
  try {
    sessionStorage.removeItem(KEY);
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
  if (notify) window.dispatchEvent(new Event(EVENT));
}
