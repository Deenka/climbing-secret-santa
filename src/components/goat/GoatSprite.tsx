/**
 * The Christmas mountain goat, drawn facing right in a 64 × 56 box with its
 * hooves on the bottom edge: shaggy white coat with a shoulder hump and fur
 * "trousers", thin black horns, a long beard, black nose and hooves, plus a
 * Santa hat and scarf. Poses only move the legs and tilt the body; where the
 * goat is on screen is the engine's job.
 */
export type GoatPose = "stand" | "walk" | "run" | "jump" | "sit" | "climb" | "fall" | "drink";

const WOOL = "#fbf8f1";
const WOOL_SHADE = "#e2d9c6";
const WOOL_DEEP = "#cfc3a9";
const BLACK = "#1d1a18";
const RED = "#d42f3a";

function Leg({ x, className, short }: { x: number; className: string; short?: boolean }) {
  return (
    <g className={className}>
      {/* Shaggy fur "trousers", a thin lower leg, a black hoof. */}
      <path d={`M${x - 1.5} 34 h8 l-1 ${short ? 6 : 9} q-3 2 -6 0z`} fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.7} />
      <rect x={x + 0.5} y={short ? 39 : 42} width={3.6} height={short ? 4 : 8} rx={1.4} fill={WOOL_SHADE} />
      <rect x={x + 0.1} y={short ? 42 : 49.5} width={4.4} height={3.5} rx={1} fill={BLACK} />
    </g>
  );
}

export function GoatSprite({ pose }: { pose: GoatPose }) {
  const tucked = pose === "jump" || pose === "climb" || pose === "fall";
  const sitting = pose === "sit" || pose === "drink";
  const tilt = pose === "climb" ? -38 : pose === "fall" ? 24 : pose === "jump" ? -10 : 0;

  return (
    <svg viewBox="0 0 64 56" width="64" height="56" className={`goat-svg goat-${pose}`} aria-hidden style={{ overflow: "visible" }}>
      <g style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "32px 40px", transition: "transform 180ms" }}>
        <g transform={sitting ? "translate(0 9)" : undefined}>
          {!sitting && (
            <>
              <Leg x={15} className="goat-leg goat-leg-b" short={tucked} />
              <Leg x={36} className="goat-leg goat-leg-a" short={tucked} />
            </>
          )}

          <path d="M10 24 q-4 -1 -3 -5 q3 0 5 3z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.7} />

          {/* Blocky body with a hump over the shoulders and a shaggy fringe */}
          <path
            d="M10 22 Q11 15 20 15 Q28 14 33 12 Q40 9 45 14 Q49 19 47 28 Q47 34 43 37 L40 39 l-2 -2 l-2 3 l-2 -2 l-2 3 l-2 -2 l-2 3 l-2 -2 l-2 3 l-2 -2 l-2 3 l-2 -3 Q9 33 10 22z"
            fill={WOOL}
            stroke={WOOL_SHADE}
            strokeWidth={1}
          />
          <path d="M16 22 q3 3 6 0 M24 25 q3 3 6 0 M33 21 q3 3 6 0 M20 30 q3 3 6 0 M30 31 q3 3 6 0" fill="none" stroke={WOOL_DEEP} strokeWidth={0.8} />

          {sitting ? (
            <>
              <path d="M19 37 h15 q2 4 -1 5 h-14 q-2 -2 0 -5z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.7} />
              <rect x={33} y={40} width={4} height={2.5} rx={1} fill={BLACK} />
              <path d="M37 37 h9 q2 3 -1 5 h-8z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.7} />
              <rect x={45} y={40} width={4} height={2.5} rx={1} fill={BLACK} />
            </>
          ) : (
            <>
              <Leg x={19} className="goat-leg goat-leg-a" short={tucked} />
              <Leg x={40} className="goat-leg goat-leg-b" short={tucked} />
            </>
          )}

          {/* Scarf */}
          <path d="M40 17 q5 5 11 2 l1 4 q-7 4 -13 -1z" fill={RED} />
          <path d="M43 21 l-2 9 l3 0 l2 -8z" fill={RED} className="goat-scarf-tail" />
          <path d="M41 18.5 l10 1.5" stroke="#fff" strokeWidth={0.8} strokeDasharray="2 2" />

          <g className="goat-head">
            {/* Thin black horns sweeping back */}
            <path d="M48 7 Q46 0 41 -2 Q45 2 46 8z" fill={BLACK} />
            <path d="M51 7 Q50 -1 45 -3 Q48 2 49 8z" fill={BLACK} opacity={0.8} />
            <path d="M46 10 q-6 -3 -9 0 q4 3 9 2z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.8} />
            {/* Long face */}
            <path d="M45 9 Q50 5 55 8 Q61 11 62 16 Q62 19 58 19 Q53 19 48 17 Q44 14 45 9z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={1} />
            <ellipse cx={60.3} cy={16.2} rx={1.6} ry={1.2} fill={BLACK} />
            <path d="M57 18.4 q2 0.8 3.6 0" fill="none" stroke={WOOL_DEEP} strokeWidth={0.6} />
            <circle cx={52.6} cy={11.4} r={1.35} fill="#d99a2b" />
            <circle cx={52.8} cy={11.4} r={0.65} fill={BLACK} />
            {/* Long beard */}
            <path d="M50 17 q2 9 -1 12 q-2 -5 -3 -11z" fill={WOOL} stroke={WOOL_SHADE} strokeWidth={0.7} />
            {/* Santa hat between the horns */}
            <path d="M44 8 q3 -8 12 -6 q-2 3 -2 6z" fill={RED} />
            <path d="M44 3 q-5 -2 -6 3" fill="none" stroke={RED} strokeWidth={3} strokeLinecap="round" />
            <circle cx={37.5} cy={6.5} r={2.4} fill="#fff" />
            <rect x={43} y={7} width={14} height={3.2} rx={1.6} fill="#fff" />
          </g>

          {pose === "drink" && (
            <g>
              <rect x={58} y={14} width={5} height={9} rx={1.2} fill="#2f9b6a" />
              <rect x={58} y={16.5} width={5} height={2} fill="#ffc94d" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
