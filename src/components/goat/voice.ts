"use client";

import { getGoatVoice, isGoatMuted, type GoatVoice } from "@/components/goat/hidden";

/**
 * The goat's voice, using the browser's own speech (no files, no service):
 * a deep male voice, or a female one (Karen, the Australian voice, where the
 * device has it). Browsers only let a page talk after the visitor has
 * clicked or tapped somewhere on it, so the goat stays quiet until then.
 * Muting from the speaker button silences it.
 */

const PREFERRED: Record<GoatVoice, string[]> = {
  male: ["Daniel", "Google UK English Male", "Fred", "Alex", "Arthur", "Aaron", "Rocko", "Ralph", "Microsoft Guy", "Microsoft David"],
  female: ["Karen", "Google UK English Female", "Samantha", "Moira", "Tessa", "Microsoft Natasha", "Microsoft Hazel", "Microsoft Zira", "Google US English"],
};

// Pitch and speed for each voice: the male one is slowed and pitched right down.
const DELIVERY: Record<GoatVoice, { pitch: number; rate: number }> = {
  male: { pitch: 0.2, rate: 0.82 },
  female: { pitch: 1.05, rate: 0.95 },
};

const chosen: Partial<Record<GoatVoice, SpeechSynthesisVoice | null>> = {};

function pickVoice(kind: GoatVoice): SpeechSynthesisVoice | null {
  if (chosen[kind] !== undefined) return chosen[kind];
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.startsWith("en"));
  if (voices.length === 0) return null; // Not loaded yet; try again next time.
  chosen[kind] = PREFERRED[kind].map((name) => voices.find((voice) => voice.name.includes(name))).find(Boolean) ?? voices[0];
  return chosen[kind];
}

const canTalk = () =>
  typeof window !== "undefined" &&
  "speechSynthesis" in window &&
  !isGoatMuted() &&
  // Without a click or tap first, the browser would refuse anyway.
  (navigator.userActivation?.hasBeenActive ?? true);

// One audio context for every bleat. Phones (iPhone especially) start a
// context "suspended" unless it's created or resumed during a tap, and limit
// how many a page may open, so the goat shares one and wakes it on each tap.
let sharedContext: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    // iPhone: play through the ringer's silent switch, like a video would.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session && session.type !== "playback") session.type = "playback";
    if (!sharedContext || sharedContext.state === "closed") {
      const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      sharedContext = new AudioCtx();
    }
    if (sharedContext.state !== "running") void sharedContext.resume().catch(() => {});
    return sharedContext;
  } catch {
    return null;
  }
}

let speechUnlocked = false;
// Safari can drop an utterance that nothing refers to before it's spoken.
let current: SpeechSynthesisUtterance | null = null;

/** With ?goatdebug in the address, shows what the goat's voice is doing. */
function debug(message: string) {
  if (typeof window === "undefined" || !location.search.includes("goatdebug")) return;
  let box = document.getElementById("goat-debug");
  if (!box) {
    box = document.createElement("pre");
    box.id = "goat-debug";
    box.style.cssText =
      "position:fixed;top:8px;left:8px;right:8px;z-index:9999;max-height:40vh;overflow:auto;margin:0;padding:8px;border-radius:8px;background:rgba(0,0,0,.85);color:#7fe0a6;font:11px/1.4 monospace;white-space:pre-wrap;pointer-events:none";
    document.body.appendChild(box);
  }
  const time = new Date().toLocaleTimeString();
  box.textContent = `${time} ${message}\n${box.textContent ?? ""}`.slice(0, 3000);
}

/**
 * Call from inside a tap or click (on iPhone, a touchend or click: a
 * pointerdown from a finger doesn't count as a tap there). Wakes the shared
 * audio context and unlocks speech with a near-silent utterance, so lines
 * that come later from timers can be heard. Speech counts as unlocked only
 * once that utterance actually starts.
 */
export function unlockAudio() {
  if (isGoatMuted()) return;
  const ctx = audioContext();
  debug(`tap: audio ${ctx?.state ?? "none"}, activated ${navigator.userActivation?.isActive ?? "?"}`);
  if (speechUnlocked || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const primer = new SpeechSynthesisUtterance("baa");
  primer.volume = 0.01;
  primer.rate = 2;
  primer.onstart = () => {
    speechUnlocked = true;
    debug("speech unlocked");
  };
  primer.onerror = (event) => debug(`unlock error: ${event.error}`);
  current = primer;
  window.speechSynthesis.speak(primer);
}

export const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Says `text` in the goat's voice. Emoji and stage directions are skipped. */
export function speak(text: string) {
  if (!canTalk()) return;
  const words = text.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\*[^*]*\*/g, "").trim();
  if (!words) return;
  const kind = getGoatVoice();
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(words);
  const voice = pickVoice(kind);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? "en-GB";
  // iPhone's speech engine only takes pitch 0.5–2 and goes silent below that
  // (it still reports "speaking"), so the deep voice uses its lowest pitch there.
  utterance.pitch = isAppleMobile() ? Math.max(0.5, DELIVERY[kind].pitch) : DELIVERY[kind].pitch;
  utterance.rate = DELIVERY[kind].rate;
  utterance.volume = 0.9;
  utterance.onstart = () => debug(`speaking (${utterance.voice?.name ?? "default voice"}, pitch ${utterance.pitch}): ${words}`);
  utterance.onerror = (event) => debug(`speech error ${event.error}: ${words}`);
  current = utterance;
  debug(`say: ${words} (unlocked ${speechUnlocked}, voices ${synth.getVoices().length})`);
  if (synth.speaking || synth.pending) {
    // Safari drops an utterance spoken right after cancel(), so wait a moment.
    synth.cancel();
    setTimeout(() => {
      synth.resume();
      if (current === utterance) synth.speak(utterance);
    }, 120);
  } else {
    // Chrome on Android can leave speech paused.
    synth.resume();
    synth.speak(utterance);
  }
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

// The bleat's pitch and tremble for each voice.
const BLEAT: Record<GoatVoice, { pitch: number; trill: number }> = {
  male: { pitch: 290, trill: 10 },
  female: { pitch: 430, trill: 11 },
};

const DURATION = 0.95;

/**
 * A synthesised "meh-eh-eh": a buzzy voice shaped by the formants of an
 * "eh" vowel, starting on a nasal "m", with the trembling wobble a real goat
 * has, sliding down in pitch at the end.
 */
export function playBleat(duration = DURATION) {
  if (isGoatMuted()) return;
  try {
    const ctx = audioContext();
    if (!ctx) return;
    const { pitch, trill } = BLEAT[getGoatVoice()];
    const now = ctx.currentTime;
    const end = now + duration;

    // The voice: a sawtooth that rises a little, then falls by a quarter.
    const source = ctx.createOscillator();
    source.type = "sawtooth";
    source.frequency.setValueAtTime(pitch, now);
    source.frequency.linearRampToValueAtTime(pitch * 1.1, now + 0.15);
    source.frequency.linearRampToValueAtTime(pitch * 0.85, end);

    // A little breath noise.
    const noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseLevel = ctx.createGain();
    noiseLevel.gain.value = 0.14;

    // The tremble: the same slow wave wobbles the pitch and pulses the volume.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = trill;
    const pitchWobble = ctx.createGain();
    pitchWobble.gain.value = pitch * 0.05;
    wobble.connect(pitchWobble).connect(source.frequency);
    const pulse = ctx.createGain();
    pulse.gain.value = 0.62;
    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0.38;
    wobble.connect(pulseDepth).connect(pulse.gain);

    const voice = ctx.createGain();
    source.connect(voice);
    noise.connect(noiseLevel).connect(voice);
    voice.connect(pulse);

    // "Eh" formants, faded in after a short nasal "m".
    const vowel = ctx.createGain();
    vowel.gain.setValueAtTime(0, now);
    vowel.gain.linearRampToValueAtTime(1, now + 0.08);
    for (const [frequency, q, level] of [
      [600, 4, 1],
      [1750, 6, 0.7],
      [2650, 8, 0.35],
    ]) {
      const band = ctx.createBiquadFilter();
      band.type = "bandpass";
      band.frequency.value = frequency;
      band.Q.value = q;
      const bandLevel = ctx.createGain();
      bandLevel.gain.value = level;
      pulse.connect(band).connect(bandLevel).connect(vowel);
    }
    const nasal = ctx.createBiquadFilter();
    nasal.type = "bandpass";
    nasal.frequency.value = 280;
    nasal.Q.value = 3;
    const nasalLevel = ctx.createGain();
    nasalLevel.gain.setValueAtTime(1.4, now);
    nasalLevel.gain.linearRampToValueAtTime(0, now + 0.08);
    pulse.connect(nasal).connect(nasalLevel);

    const volume = ctx.createGain();
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(BLEAT_VOLUME, now + 0.04);
    volume.gain.setValueAtTime(BLEAT_VOLUME, end - Math.min(0.22, duration / 3));
    volume.gain.linearRampToValueAtTime(0, end);
    vowel.connect(volume);
    nasalLevel.connect(volume);
    volume.connect(ctx.destination);

    for (const node of [source, noise, wobble]) {
      node.start(now);
      node.stop(end + 0.05);
    }
  } catch {
    // No audio available: the speech bubble is enough.
  }
}

const BLEAT_VOLUME = 0.9;

let lastClickBleat = 0;

/**
 * A short "meh" for pressing a button anywhere in the app. Quiet when the
 * goat is muted, and at most one every 300 ms so quick taps don't pile up.
 */
export function playClickBleat() {
  const now = Date.now();
  if (now - lastClickBleat < 300) return;
  lastClickBleat = now;
  playBleat(0.4);
}
