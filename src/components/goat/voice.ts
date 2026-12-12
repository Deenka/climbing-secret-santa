"use client";

import { isGoatMuted } from "@/components/goat/hidden";

/**
 * The goat's deep voice, using the browser's own speech (no files, no
 * service). Browsers only let a page talk after the visitor has clicked or
 * tapped somewhere on it, so the goat stays quiet until then. Muting from
 * the speaker button silences it.
 */

let chosen: SpeechSynthesisVoice | null | undefined;

function pickVoice(): SpeechSynthesisVoice | null {
  if (chosen !== undefined) return chosen;
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.startsWith("en"));
  if (voices.length === 0) return null; // Not loaded yet; try again next time.
  const preferred = ["Daniel", "Google UK English Male", "Fred", "Alex", "Arthur", "Aaron", "Rocko", "Ralph", "Microsoft Guy", "Microsoft David"];
  chosen = preferred.map((name) => voices.find((voice) => voice.name.includes(name))).find(Boolean) ?? voices[0];
  return chosen;
}

const canTalk = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  !isGoatMuted() &&
  // Without a click or tap first, the browser would refuse anyway.
  (navigator.userActivation?.hasBeenActive ?? true);

/** Says `text` in a slow, deep voice. Emoji and stage directions are skipped. */
export function speak(text: string) {
  if (!canTalk()) return;
  const words = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\*[^*]*\*/g, "").trim();
  if (!words) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(words);
  const voice = pickVoice();
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? "en-GB";
  utterance.pitch = 0.2;
  utterance.rate = 0.82;
  utterance.volume = 0.9;
  synth.speak(utterance);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

/** A synthesised bleat: a buzzy tone with a fast wobble. */
export function playBleat() {
  if (isGoatMuted()) return;
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(420, now);
    voice.frequency.linearRampToValueAtTime(340, now + 0.7);
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 28;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = 45;
    wobble.connect(wobbleDepth).connect(voice.frequency);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(0.18, now + 0.05);
    volume.gain.setValueAtTime(0.18, now + 0.45);
    volume.gain.linearRampToValueAtTime(0, now + 0.75);
    voice.connect(filter).connect(volume).connect(ctx.destination);
    voice.start(now);
    wobble.start(now);
    voice.stop(now + 0.8);
    wobble.stop(now + 0.8);
    setTimeout(() => ctx.close(), 1200);
  } catch {
    // No audio available: the speech bubble is enough.
  }
}
