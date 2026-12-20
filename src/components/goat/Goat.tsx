"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { GoatFace } from "@/components/goat/GoatFace";
import { GoatMenu } from "@/components/goat/GoatMenu";
import { GoatProp, PROP_SIZE, type PropKind } from "@/components/goat/GoatProps";
import { GoatSprite, type GoatPose } from "@/components/goat/GoatSprite";
import { setGoatMuted, setGoatVoice, useGoatHidden, useGoatMuted, useGoatVoice } from "@/components/goat/hidden";
import { isAppleMobile, playBleat, playClickBleat, speak, stopSpeaking, unlockAudio } from "@/components/goat/voice";

/**
 * A Christmas mountain goat that wanders along the bottom edge of the
 * screen. It bleats now and then, and every 30 seconds it does one of 20
 * tricks (a rock top-out, a failed V3, a deckchair with a Tenzing and a TREK
 * bar, a hangboard session, a present, a Christmas tree, a carol, a nap, a
 * selfie, a 360 dyno, a hypnotic stare from the corner and more), going
 * through all of them before repeating. Props rise up next to it and the
 * goat always walks or jumps to them, so it never teleports.
 *
 * Everything but the goat itself ignores clicks, so nothing on the page is
 * blocked. Clicking the goat bleats and opens a menu to report a bug, send
 * an idea or a message, or bring your own AI. It can be hidden from the
 * footer.
 */

const GOAT_WIDTH = 64;
const WALK_SPEED = 55; // px per second
const RUN_SPEED = 240;
const FIRST_TRICK_MS = 10_000;
const TRICK_EVERY_MS = 30_000;
const EDGE = 6;
const MUTE_SPACE = 48;

const SILENT_TIP_SEEN = "goat-silent-tip-seen";
const BLEATS = ["Baaa!", "Beeeh! 🎄", "Meh-eh-eh!", "Baaa-ho-ho! 🎅"];

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
const shuffle = <T,>(items: T[]) => items.map((item) => [Math.random(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

class Stopped extends Error {}

const subscribeNothing = () => () => {};

export type GoatMe = { name: string; email: string };

export function Goat({ name, me }: { name?: string; me?: GoatMe }) {
  const hidden = useGoatHidden();
  const inBrowser = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (!inBrowser || hidden) return null;
  return <GoatStage name={name} me={me} />;
}

function GoatStage({ name, me }: { name?: string; me?: GoatMe }) {
  const goatRef = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<GoatPose>("stand");
  const [facing, setFacing] = useState<1 | -1>(-1);
  const [bubble, setBubble] = useState<string | null>(null);
  const [prop, setProp] = useState<{ kind: PropKind; x: number; up: boolean; shake?: boolean } | null>(null);
  const [chalk, setChalk] = useState(0);
  const [effect, setEffect] = useState<{ kind: "snow" | "flash" | "notes" | "zzz"; id: number } | null>(null);
  const [spin, setSpin] = useState(false);
  const [stare, setStare] = useState<{ side: "left" | "right"; big: boolean; bubble?: string } | null>(null);
  const [menu, setMenu] = useState<"left" | "right" | null>(null);
  const nameRef = useRef(name);
  const pausedRef = useRef(false);
  const muted = useGoatMuted();
  const voice = useGoatVoice();
  const [heartbreak, setHeartbreak] = useState(0);
  // iPhone mutes the goat's spoken lines (not its bleats) in Silent mode, and
  // a page can't tell, so iPhone visitors get a one-time tip after their first tap.
  const [silentTip, setSilentTip] = useState(false);
  const closeSilentTip = () => {
    setSilentTip(false);
    try {
      localStorage.setItem(SILENT_TIP_SEEN, "1");
    } catch {
      // Storage blocked: the tip may show again next visit.
    }
  };
  const bubbleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = (text: string, ms: number) => {
    setBubble(text);
    clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setBubble(null), ms);
  };

  useEffect(() => {
    pausedRef.current = menu !== null;
  }, [menu]);

  useEffect(() => {
    nameRef.current = name;
  }, [name]);

  // A short bleat for every button pressed in the app. The goat's own
  // buttons (the goat, mute and voice) make their own sounds.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest("button, input[type=submit], input[type=button]");
      if (!button || (button as HTMLButtonElement).disabled) return;
      if (button.closest(".goat-button, .goat-mute")) return;
      playClickBleat();
    };
    document.addEventListener("click", onClick);
    // Phones only allow sound that starts during a tap, so every tap wakes
    // the goat's audio for the bleats and lines that come later.
    // (touchend and click, not pointerdown: on iPhone a finger's pointerdown
    // doesn't count as a tap, so sound started there stays blocked.)
    let tipChecked = false;
    const onTap = () => {
      unlockAudio();
      if (tipChecked) return;
      tipChecked = true;
      let seen = false;
      try {
        seen = localStorage.getItem(SILENT_TIP_SEEN) === "1";
      } catch {}
      if (!seen && isAppleMobile() && localStorage.getItem("goat-muted") !== "1") setSilentTip(true);
    };
    document.addEventListener("touchend", onTap);
    document.addEventListener("click", onTap);
    document.addEventListener("keydown", onTap);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("touchend", onTap);
      document.removeEventListener("click", onTap);
      document.removeEventListener("keydown", onTap);
    };
  }, []);

  useEffect(() => {
    const el = goatRef.current;
    if (!el) return;

    let alive = true;
    const pos = { x: Math.max(EDGE, window.innerWidth - GOAT_WIDTH - 80), y: 0 };
    const render = () => {
      el.style.transform = `translate3d(${pos.x}px, ${-pos.y}px, 0)`;
      // Keep the speech bubble on screen near the edges.
      el.dataset.side = pos.x < 110 ? "left" : pos.x > window.innerWidth - GOAT_WIDTH - 150 ? "right" : "mid";
    };
    render();

    // The right edge leaves room for the mute button in the corner.
    const maxX = () => Math.max(EDGE, window.innerWidth - GOAT_WIDTH - MUTE_SPACE);
    const clampX = (x: number) => Math.min(maxX(), Math.max(EDGE, x));
    const check = () => {
      if (!alive) throw new Stopped();
    };
    const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
    const sleep = async (ms: number) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      check();
    };
    let heading: 1 | -1 = -1;
    const face = (direction: number) => {
      if (direction === 0) return;
      heading = direction > 0 ? 1 : -1;
      setFacing(heading);
    };
    let effectId = 0;
    const fx = async (kind: "snow" | "flash" | "notes" | "zzz", ms: number) => {
      setEffect({ kind, id: ++effectId });
      await sleep(ms);
      setEffect(null);
    };
    /** Shows a speech bubble; with `aloud`, the goat also says it in its deep voice. */
    const say = async (text: string, ms: number, aloud = false) => {
      setBubble(text);
      if (aloud) speak(text);
      await sleep(ms);
      setBubble(null);
    };

    const walkTo = async (target: number, speed = WALK_SPEED, gait: GoatPose = "walk", backwards = false) => {
      const tx = clampX(target);
      if (Math.abs(tx - pos.x) < 1) return;
      face(backwards ? pos.x - tx : tx - pos.x);
      setPose(gait);
      let last = performance.now();
      while (Math.abs(tx - pos.x) > 0.5) {
        const now = await frame();
        check();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const step = Math.min(speed * dt, Math.abs(tx - pos.x));
        pos.x += Math.sign(tx - pos.x) * step;
        render();
      }
      setPose("stand");
    };

    /** A parabolic hop from where the goat is to (x, y), peaking `height` px above the straight line. */
    const jumpTo = async (target: number, y: number, ms: number, height: number, airPose: GoatPose = "jump") => {
      const tx = clampX(target);
      const x0 = pos.x;
      const y0 = pos.y;
      face(tx - x0);
      setPose(airPose);
      const start = performance.now();
      for (;;) {
        const now = await frame();
        check();
        const t = Math.min(1, (now - start) / ms);
        pos.x = x0 + (tx - x0) * t;
        pos.y = y0 + (y - y0) * t + height * 4 * t * (1 - t);
        render();
        if (t >= 1) break;
      }
      setPose("stand");
    };

    /**
     * Raises a prop next to the goat, ahead of it if there's room. Returns
     * where it is and the spots just left and right of it.
     */
    const raiseProp = async (kind: PropKind) => {
      const { width } = PROP_SIZE[kind];
      const screen = window.innerWidth;
      const ahead = heading > 0 ? pos.x + GOAT_WIDTH + 70 : pos.x - 70 - width;
      const x = Math.min(screen - width - EDGE - GOAT_WIDTH, Math.max(EDGE + GOAT_WIDTH, ahead));
      setProp({ kind, x, up: false });
      await frame();
      setProp({ kind, x, up: true });
      await sleep(650);
      return { x, width, left: clampX(x - GOAT_WIDTH - 4), right: clampX(x + width + 4) };
    };
    const lowerProp = async () => {
      setProp((current) => (current ? { ...current, up: false } : null));
      await sleep(650);
      setProp(null);
    };
    /** The side of the prop the goat is on, and the opposite one. */
    const sides = (spot: { x: number; width: number; left: number; right: number }) => {
      const fromLeft = pos.x + GOAT_WIDTH / 2 < spot.x + spot.width / 2;
      return fromLeft ? { near: spot.left, far: spot.right, fromLeft } : { near: spot.right, far: spot.left, fromLeft };
    };

    const tricks: Record<string, () => Promise<void>> = {
      rock: async () => {
        const spot = await raiseProp("rock");
        const { near, far } = sides(spot);
        await walkTo(near);
        await jumpTo(spot.x + spot.width / 2 - GOAT_WIDTH / 2, PROP_SIZE.rock.standY ?? 50, 650, 48);
        await say(pick(["Top out! 🏔️", "King of the boulder 🐐", "Best view at the crag!"]), 2600, true);
        await jumpTo(far, 0, 600, 34);
        await lowerProp();
      },
      boulder: async () => {
        const spot = await raiseProp("boulder");
        const { near, fromLeft } = sides(spot);
        await walkTo(near);
        face(fromLeft ? 1 : -1);
        await say("Flash go… 👀", 1300);
        const onWall = fromLeft ? spot.x - 26 : spot.x + spot.width - 38;
        await jumpTo(onWall, 44, 480, 16, "climb");
        setPose("climb");
        // Hang on and shake a bit, then peel off.
        for (let i = 0; i < 6; i++) {
          pos.x += i % 2 ? 1.5 : -1.5;
          render();
          await sleep(140);
        }
        await jumpTo(near, 0, 420, 6, "fall");
        face(fromLeft ? 1 : -1);
        await say(`Hey ${nameRef.current ?? "man"}, I heard it's V3. That's V2 at my gym.`, 4800, true);
        await lowerProp();
      },
      chair: async () => {
        const spot = await raiseProp("chair");
        const { near } = sides(spot);
        await walkTo(near);
        await jumpTo(spot.x + 2, 0, 380, 14);
        face(1);
        setPose("sit");
        await say("Rest day. Tenzing and a TREK bar 🥤", 3200, true);
        setPose("drink");
        await say("*slurp*", 1600);
        setPose("sit");
        await say("Flapjack o'clock 🍪", 2000, true);
        await sleep(800);
        await jumpTo(near, 0, 380, 14);
        await lowerProp();
      },
      sprint: async () => {
        const target = pos.x > window.innerWidth / 2 ? EDGE : maxX();
        setBubble("Approach run! 💨");
        await walkTo(target, RUN_SPEED, "run");
        setBubble(null);
        await sleep(600);
      },
      dyno: async () => {
        await say("Watch this…", 1200);
        const landing = clampX(pos.x + heading * 50);
        await jumpTo(landing, 0, 750, 95);
        await say("Dyno! 💥", 1800, true);
      },
      stare: async () => {
        // Walk to the nearer edge, then zoom into a big face in that corner.
        const side = pos.x + GOAT_WIDTH / 2 < window.innerWidth / 2 ? "left" : "right";
        await walkTo(side === "left" ? EDGE : maxX());
        face(side === "left" ? 1 : -1);
        setStare({ side, big: false });
        await frame();
        setStare({ side, big: true });
        await sleep(700);
        const who = nameRef.current ? `${nameRef.current}… ` : "";
        setStare({ side, big: true, bubble: `${who}look into my eyes…` });
        speak(`${who}look into my eyes`);
        await sleep(2600);
        const order = pick(["You will buy them a chalk bag.", "You will send the project.", "You will gift a Scavenger rope rug."]);
        setStare({ side, big: true, bubble: order });
        speak(order);
        await sleep(3000);
        setStare({ side, big: false });
        await sleep(650);
        setStare(null);
      },
      gift: async () => {
        const spot = await raiseProp("gift");
        const { near, far } = sides(spot);
        await walkTo(near);
        await say("A present? 👀", 1300);
        await jumpTo(spot.x + spot.width / 2 - GOAT_WIDTH / 2, PROP_SIZE.gift.standY ?? 44, 520, 34);
        await say(pick(["Is this for me? 🎁", "Please be a new chalk bag…", "Shake test: sounds like a cam."]), 2600, true);
        await jumpTo(far, 0, 520, 26);
        await lowerProp();
      },
      tree: async () => {
        const spot = await raiseProp("tree");
        const { near } = sides(spot);
        await walkTo(near);
        face(spot.x > pos.x ? 1 : -1);
        await say("Who put the star up there?", 1800, true);
        for (let i = 0; i < 2; i++) await jumpTo(pos.x, 0, 420, 40);
        await say("Fine. I'm the star now ⭐", 2400, true);
        await lowerProp();
      },
      hangboard: async () => {
        const spot = await raiseProp("hangboard");
        const { near } = sides(spot);
        await walkTo(near);
        await say("Finger day 💪", 1200);
        await jumpTo(spot.x + spot.width / 2 - GOAT_WIDTH / 2, PROP_SIZE.hangboard.standY ?? 58, 520, 20, "climb");
        setPose("climb");
        for (const count of ["7…", "8…", "9…", "10! 🔥"]) await say(count, 700);
        await jumpTo(near, 0, 420, 6, "fall");
        await say("Tendons: noted.", 1600, true);
        await lowerProp();
      },
      headbutt: async () => {
        const spot = await raiseProp("rock");
        const { near, fromLeft } = sides(spot);
        await walkTo(near);
        face(fromLeft ? 1 : -1);
        const start = pos.x;
        await walkTo(start + (fromLeft ? 14 : -14), RUN_SPEED, "run");
        setProp((current) => (current ? { ...current, shake: true } : null));
        await say("BONK! 🪨", 900);
        setProp((current) => (current ? { ...current, shake: false } : null));
        await walkTo(start, WALK_SPEED, "walk", true);
        await say("Testing the holds. Solid.", 2000, true);
        await lowerProp();
      },
      nap: async () => {
        setPose("sit");
        void fx("zzz", 4200);
        await say("Zzz…", 4200);
        setPose("stand");
        await say("Huh? I was visualising the crux.", 2400, true);
      },
      selfie: async () => {
        face(heading * -1);
        await say("Hold on, story time 📱", 1400);
        await fx("flash", 450);
        await say(pick(["📸 Tag me @goat.crimps", "📸 Crag fit check ✅", "📸 Send it to the group chat!"]), 2200, true);
      },
      carol: async () => {
        void fx("notes", 5200);
        await say("🎶 Jingle bells, chalky smells…", 2600, true);
        await say("🎶 …Santa lost his rope! 🎅", 2600);
      },
      snow: async () => {
        void fx("snow", 3600);
        await say("Let it snow ❄️ Crag's closed.", 3600, true);
      },
      moonwalk: async () => {
        const target = clampX(pos.x + (pos.x > window.innerWidth / 2 ? -160 : 160));
        setBubble("Smooth like a slab 😎");
        await walkTo(target, WALK_SPEED * 0.9, "walk", true);
        setBubble(null);
      },
      hops: async () => {
        setBubble("Rock hop, rock hop…");
        const direction = pos.x > window.innerWidth / 2 ? -1 : 1;
        for (let i = 0; i < 3; i++) {
          await jumpTo(pos.x + direction * 42, 0, 360, 26);
          await sleep(140);
        }
        setBubble(null);
        await say("Approach done ✅", 1400);
      },
      spin: async () => {
        await say("360 dyno, watch…", 1100);
        setSpin(true);
        await jumpTo(pos.x, 0, 700, 80);
        setSpin(false);
        await say(pick(["Stuck it! 🤸", "Nobody saw that wobble."]), 1800, true);
      },
      beta: async () => {
        const who = nameRef.current ? `${nameRef.current}, ` : "";
        await say(`${who}want some beta? 🧐`, 1800);
        await say("Left heel hook, right knee bar…", 2200, true);
        await say("…then just pull harder. 💪", 2200, true);
      },
      countdown: async () => {
        const now = new Date();
        const christmas = new Date(now.getFullYear(), 11, 25);
        const days = Math.ceil((christmas.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000);
        const line =
          days > 1 ? `${days} sleeps till Christmas 🎄` : days === 1 ? "One sleep till Christmas! 🎅" : days === 0 ? "Merry Christmas! Did Santa bring chalk? 🎁" : "Christmas is over. Back to training 🏋️";
        await say(line, 2800, true);
      },
      chalk: async () => {
        setPose("stand");
        setChalk((n) => n + 1);
        await say("Chalk up! ✋", 2000, true);
      },
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onResize = () => {
      pos.x = clampX(pos.x);
      render();
    };
    window.addEventListener("resize", onResize);

    const run = async () => {
      if (reducedMotion) {
        // Stand still, but still bleat and say hello now and then.
        while (alive) {
          await sleep(random(40_000, 75_000));
          if (pausedRef.current) continue;
          playBleat();
          await say(pick(BLEATS), 1900);
        }
        return;
      }
      const order = shuffle(Object.keys(tricks));
      let next = 0;
      let nextTrick = performance.now() + FIRST_TRICK_MS;
      // In development, ?goat=<trick> runs that trick first, after two seconds.
      const asked = process.env.NODE_ENV !== "production" ? new URLSearchParams(location.search).get("goat") : null;
      if (asked && asked in tricks) {
        order.splice(order.indexOf(asked), 1);
        order.unshift(asked);
        nextTrick = performance.now() + 2000;
      }
      let nextBleat = performance.now() + random(20_000, 35_000);
      while (alive) {
        if (pausedRef.current) {
          // The menu is open: stand still until it closes.
          setPose("stand");
          await sleep(300);
          continue;
        }
        const now = performance.now();
        if (now >= nextTrick) {
          await tricks[order[next++ % order.length]]();
          setPose("stand");
          nextTrick = performance.now() + TRICK_EVERY_MS;
          continue;
        }
        if (now >= nextBleat) {
          const greeting = nameRef.current && Math.random() < 0.3 ? `Merry Christmas, ${nameRef.current}! 🎄` : pick(BLEATS);
          // A real bleat now and then, not just a bubble.
          playBleat();
          await say(greeting, 1900, greeting.startsWith("Merry"));
          nextBleat = performance.now() + random(40_000, 75_000);
          continue;
        }
        // Wander somewhere else along the edge, then pause.
        // Short legs (a few seconds each), so tricks and bleats come on time.
        const distance = random(80, 280);
        const direction = pos.x - distance < EDGE ? 1 : pos.x + distance > maxX() ? -1 : Math.random() < 0.5 ? -1 : 1;
        const target = pos.x + direction * distance;
        await walkTo(target);
        await sleep(random(1200, 4200));
      }
    };
    run().catch((error) => {
      if (!(error instanceof Stopped)) console.error(error);
    });

    return () => {
      alive = false;
      stopSpeaking();
      window.removeEventListener("resize", onResize);
    };
    // The engine runs once per mount; it reads the latest name through a ref.
  }, []);

  return (
    <div className="goat-stage" aria-hidden={false}>
      {prop && (
        <div
          className={`goat-prop${prop.shake ? " goat-prop-shake" : ""}`}
          style={{ left: prop.x, transform: prop.up ? "translateY(0)" : "translateY(110%)" }}
        >
          <GoatProp kind={prop.kind} />
        </div>
      )}
      {stare && (
        <div className={`goat-face goat-face-${stare.side}`} style={{ transform: stare.big ? "scale(1)" : "scale(0.18)", opacity: stare.big ? 1 : 0 }}>
          {stare.bubble && <div className="goat-face-bubble">{stare.bubble}</div>}
          <GoatFace />
        </div>
      )}
      {menu && (
        <div className={`goat-menu-wrap goat-menu-${menu}`}>
          <GoatMenu me={me} onClose={() => setMenu(null)} />
        </div>
      )}
      {silentTip && !muted && (
        <div className="goat-silent-tip" role="status">
          <p>
            🔕 <strong>Want to hear the goat talk?</strong> Turn off Silent mode with the switch on the side of your
            iPhone. Bleats play either way.
          </p>
          <button type="button" onClick={closeSilentTip}>
            Got it
          </button>
        </div>
      )}
      <button
        type="button"
        className="goat-mute goat-voice"
        aria-label={voice === "female" ? "Switch the goat to a male voice" : "Switch the goat to a female voice"}
        title={voice === "female" ? "Switch to the male voice" : "Switch to the female voice"}
        onClick={() => {
          const next = voice === "female" ? "male" : "female";
          setGoatVoice(next);
          const line = next === "female" ? "She-goat in the house! Baaa!" : "Back to the gym bro voice. Baaa!";
          flash(`${line} ${next === "female" ? "💃" : "💪"}`, 2600);
          if (muted) return;
          playBleat();
          setTimeout(() => speak(line), 900);
        }}
      >
        <span aria-hidden>{voice === "female" ? "♀" : "♂"}</span>
      </button>
      <button
        type="button"
        className="goat-mute"
        aria-pressed={muted}
        aria-label={muted ? "Let the goat talk again" : "Mute the goat"}
        title={muted ? "Unmute the goat" : "Mute the goat"}
        onClick={() => {
          if (muted) {
            setGoatMuted(false);
            flash("You missed me! 🐐", 2200);
            speak("You missed me!");
          } else {
            stopSpeaking();
            setGoatMuted(true);
            setHeartbreak((n) => n + 1);
            flash("You don't wanna hear me anymore? 💔 Fine. I can still write.", 4200);
          }
        }}
      >
        {muted ? (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden>
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            <path d="M16 9.5q2 2.5 0 5M18.5 7q4 5 0 10" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
          </svg>
        )}
        {heartbreak > 0 && (
          <span key={heartbreak} className="goat-heartbreak" aria-hidden>
            <span className="goat-heart-left">❤</span>
            <span className="goat-heart-right">❤</span>
          </span>
        )}
      </button>
      <div ref={goatRef} className="goat" style={{ opacity: stare?.big ? 0 : 1, transition: "opacity 300ms" }}>
        {bubble && <div className="goat-bubble">{bubble}</div>}
        {chalk > 0 && <div key={`chalk-${chalk}`} className="goat-chalk" aria-hidden />}
        {effect && (
          <div key={`fx-${effect.id}`} className={`goat-fx goat-fx-${effect.kind}`} aria-hidden>
            {effect.kind !== "flash" &&
              Array.from({ length: effect.kind === "snow" ? 8 : 3 }, (_, i) => (
                <span key={i} style={{ "--i": i } as CSSProperties}>
                  {effect.kind === "snow" ? "❄" : effect.kind === "notes" ? (i % 2 ? "♫" : "♪") : i === 1 ? "Z" : "z"}
                </span>
              ))}
          </div>
        )}
        <button
          type="button"
          className="goat-button"
          aria-label="Christmas goat. Click to report a bug, send an idea or a message, or bring your own AI."
          aria-expanded={menu !== null}
          onClick={(event) => {
            if (menu) {
              setMenu(null);
              return;
            }
            playBleat();
            setBubble(null);
            setTimeout(() => speak("How can I help?"), 750);
            const box = event.currentTarget.getBoundingClientRect();
            setMenu(box.left + box.width / 2 < window.innerWidth / 2 ? "left" : "right");
          }}
        >
          <span className={spin ? "goat-spin" : undefined} style={{ display: "block" }}>
            <span style={{ display: "block", transform: `scaleX(${facing})` }}>
              <GoatSprite pose={pose} />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
