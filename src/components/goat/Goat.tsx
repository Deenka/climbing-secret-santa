"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { GoatFace } from "@/components/goat/GoatFace";
import { GoatMenu } from "@/components/goat/GoatMenu";
import { GoatProp, PROP_SIZE, type PropKind } from "@/components/goat/GoatProps";
import { GoatSprite, type GoatPose } from "@/components/goat/GoatSprite";
import { useGoatHidden } from "@/components/goat/hidden";

/**
 * A Christmas mountain goat that wanders along the bottom edge of the
 * screen. It bleats now and then, and about once a minute it does a trick:
 * tops out on a rock, tries a V3, sits down with a Tenzing and a TREK bar,
 * sprints, dynos, chalks up, or walks to the edge and zooms into a big face
 * with hypnotic eyes in the corner. Props rise up next to it and the goat
 * always walks or jumps to them, so it never teleports.
 *
 * Everything but the goat itself ignores clicks, so nothing on the page is
 * blocked. Clicking the goat bleats and opens a menu to report a bug, send
 * an idea or a message, or bring your own AI. It can be hidden from the
 * footer.
 */

const GOAT_WIDTH = 64;
const WALK_SPEED = 55; // px per second
const RUN_SPEED = 240;
const FIRST_TRICK_MS = 15_000;
const TRICK_EVERY_MS = 60_000;
const EDGE = 6;

const BLEATS = ["Baaa!", "Beeeh! 🎄", "Meh-eh-eh!", "Baaa-ho-ho! 🎅"];

const random = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
const shuffle = <T,>(items: T[]) => items.map((item) => [Math.random(), item] as const).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

class Stopped extends Error {}

const subscribeNothing = () => () => {};

export function Goat({ name, signedIn }: { name?: string; signedIn: boolean }) {
  const hidden = useGoatHidden();
  const inBrowser = useSyncExternalStore(subscribeNothing, () => true, () => false);
  if (!inBrowser || hidden) return null;
  return <GoatStage name={name} signedIn={signedIn} />;
}

/** A synthesised bleat: a buzzy tone with a fast wobble. */
function playBleat() {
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

function GoatStage({ name, signedIn }: { name?: string; signedIn: boolean }) {
  const goatRef = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState<GoatPose>("stand");
  const [facing, setFacing] = useState<1 | -1>(-1);
  const [bubble, setBubble] = useState<string | null>(null);
  const [prop, setProp] = useState<{ kind: PropKind; x: number; up: boolean } | null>(null);
  const [chalk, setChalk] = useState(0);
  const [stare, setStare] = useState<{ side: "left" | "right"; big: boolean; bubble?: string } | null>(null);
  const [menu, setMenu] = useState<"left" | "right" | null>(null);
  const nameRef = useRef(name);
  const pausedRef = useRef(false);

  useEffect(() => {
    pausedRef.current = menu !== null;
  }, [menu]);

  useEffect(() => {
    nameRef.current = name;
  }, [name]);

  useEffect(() => {
    const el = goatRef.current;
    if (!el) return;

    let alive = true;
    const pos = { x: Math.max(EDGE, window.innerWidth - GOAT_WIDTH - 80), y: 0 };
    const render = () => {
      el.style.transform = `translate3d(${pos.x}px, ${-pos.y}px, 0)`;
      // Keep the speech bubble on screen near the edges.
      el.dataset.side = pos.x < 110 ? "left" : pos.x > window.innerWidth - GOAT_WIDTH - 110 ? "right" : "mid";
    };
    render();

    const maxX = () => Math.max(EDGE, window.innerWidth - GOAT_WIDTH - EDGE);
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
    const say = async (text: string, ms: number) => {
      setBubble(text);
      await sleep(ms);
      setBubble(null);
    };

    const walkTo = async (target: number, speed = WALK_SPEED, gait: GoatPose = "walk") => {
      const tx = clampX(target);
      if (Math.abs(tx - pos.x) < 1) return;
      face(tx - pos.x);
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
        await say(pick(["Top out! 🏔️", "King of the boulder 🐐", "Best view at the crag!"]), 2600);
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
        const who = nameRef.current ? `, ${nameRef.current}` : "";
        await say(`I heard it's V3${who}. That's V2 at my gym.`, 4800);
        await lowerProp();
      },
      chair: async () => {
        const spot = await raiseProp("chair");
        const { near } = sides(spot);
        await walkTo(near);
        await jumpTo(spot.x + 2, 0, 380, 14);
        face(1);
        setPose("sit");
        await say("Rest day. Tenzing and a TREK bar 🥤", 3200);
        setPose("drink");
        await say("*slurp*", 1600);
        setPose("sit");
        await say("Flapjack o'clock 🍪", 2000);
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
        await say("Dyno! 💥", 1800);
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
        await sleep(2600);
        setStare({ side, big: true, bubble: pick(["You will buy them a chalk bag.", "You will send the project.", "You will gift a Scavenger rope rug."]) });
        await sleep(3000);
        setStare({ side, big: false });
        await sleep(650);
        setStare(null);
      },
      chalk: async () => {
        setPose("stand");
        setChalk((n) => n + 1);
        await say("Chalk up! ✋", 2000);
      },
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const onResize = () => {
      pos.x = clampX(pos.x);
      render();
    };
    window.addEventListener("resize", onResize);

    const run = async () => {
      if (reducedMotion) return; // Stand still; clicking still bleats.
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
          await say(greeting, 1900);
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
      window.removeEventListener("resize", onResize);
    };
    // The engine runs once per mount; it reads the latest name through a ref.
  }, []);

  return (
    <div className="goat-stage" aria-hidden={false}>
      {prop && (
        <div
          className="goat-prop"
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
          <GoatMenu signedIn={signedIn} onClose={() => setMenu(null)} />
        </div>
      )}
      <div ref={goatRef} className="goat" style={{ opacity: stare?.big ? 0 : 1, transition: "opacity 300ms" }}>
        {bubble && <div className="goat-bubble">{bubble}</div>}
        {chalk > 0 && <div key={chalk} className="goat-chalk" aria-hidden />}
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
            const box = event.currentTarget.getBoundingClientRect();
            setMenu(box.left + box.width / 2 < window.innerWidth / 2 ? "left" : "right");
          }}
        >
          <span style={{ display: "block", transform: `scaleX(${facing})` }}>
            <GoatSprite pose={pose} />
          </span>
        </button>
      </div>
    </div>
  );
}
