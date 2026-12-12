/**
 * Things that rise up from the bottom edge for the goat's tricks. Each is
 * drawn with its base on the bottom edge. Sizes are exported so the engine
 * knows where the goat can stand.
 */
export type PropKind = "rock" | "boulder" | "chair" | "gift" | "tree" | "hangboard";

export const PROP_SIZE: Record<PropKind, { width: number; height: number; standY?: number }> = {
  // standY: how high the goat's hooves are when it stands on top.
  rock: { width: 104, height: 58, standY: 50 },
  boulder: { width: 74, height: 124 },
  chair: { width: 96, height: 62 },
  gift: { width: 58, height: 46, standY: 44 },
  tree: { width: 72, height: 112 },
  // standY here: where the goat's hooves are while it hangs off the board.
  hangboard: { width: 92, height: 124, standY: 58 },
};

export function GoatProp({ kind }: { kind: PropKind }) {
  const { width, height } = PROP_SIZE[kind];
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden style={{ overflow: "visible" }}>
      {kind === "rock" && <Rock />}
      {kind === "boulder" && <Boulder />}
      {kind === "chair" && <Chair />}
      {kind === "gift" && <Gift />}
      {kind === "tree" && <Tree />}
      {kind === "hangboard" && <Hangboard />}
    </svg>
  );
}

function Rock() {
  return (
    <g>
      <path d="M2 58 L10 22 Q16 8 34 8 L70 6 Q90 8 96 24 L102 58Z" fill="#6f7b96" stroke="#4d5873" strokeWidth={1.5} />
      <path d="M18 30 l14 -6 M62 20 l16 6 M40 40 l18 -4" stroke="#56617c" strokeWidth={2} strokeLinecap="round" />
      {/* Snow cap */}
      <path d="M11 20 Q16 6 34 6 L70 4 Q90 6 95 22 Q86 16 78 20 Q70 13 60 18 Q48 12 38 18 Q26 12 18 20Z" fill="#fff" />
      <circle cx={84} cy={44} r={3} fill="#ff6b6b" />
    </g>
  );
}

function Boulder() {
  const holds = [
    { x: 20, y: 102, c: "#ffc94d" },
    { x: 46, y: 86, c: "#ff6b6b" },
    { x: 24, y: 66, c: "#4dd4a6" },
    { x: 48, y: 46, c: "#6fb3ff" },
    { x: 30, y: 24, c: "#ffc94d" },
  ];
  return (
    <g>
      <path d="M4 124 L10 18 Q14 4 30 4 L58 6 Q70 10 70 26 L72 124Z" fill="#7a86a3" stroke="#4d5873" strokeWidth={1.5} />
      <path d="M12 14 Q30 0 62 8 Q52 4 44 10 Q32 4 20 12Z" fill="#fff" />
      {holds.map((hold) => (
        <ellipse key={`${hold.x}-${hold.y}`} cx={hold.x} cy={hold.y} rx={6} ry={4} fill={hold.c} stroke="#00000033" />
      ))}
      {/* Grade tape */}
      <rect x={6} y={110} width={24} height={11} rx={2} fill="#fff" transform="rotate(-6 18 116)" />
      <text x={18} y={119} fontSize={9} fontWeight={700} textAnchor="middle" fill="#d42f3a" transform="rotate(-6 18 116)">
        V3
      </text>
    </g>
  );
}

function Chair() {
  return (
    <g>
      {/* Deckchair */}
      <path d="M6 62 L30 18 M52 62 L30 18 M16 62 L46 30" stroke="#8b5a2b" strokeWidth={3} strokeLinecap="round" />
      <path d="M20 44 L36 16 L46 22 L32 50Z" fill="#d42f3a" />
      <path d="M24 37 L40 19 M28 44 L43 21" stroke="#fff" strokeWidth={3} />
      {/* Little table with a Tenzing can and a TREK bar */}
      <rect x={64} y={38} width={30} height={4} rx={2} fill="#8b5a2b" />
      <path d="M68 42 L66 62 M90 42 L92 62" stroke="#8b5a2b" strokeWidth={3} strokeLinecap="round" />
      <rect x={68} y={24} width={9} height={14} rx={2} fill="#2f9b6a" />
      <rect x={68} y={28} width={9} height={4} fill="#ffc94d" />
      <text x={72.5} y={36.6} fontSize={2.9} fontWeight={700} textAnchor="middle" fill="#fff">
        TENZING
      </text>
      <rect x={79} y={32} width={14} height={6} rx={1.5} fill="#e0a43a" />
      <text x={86} y={36.6} fontSize={3.6} fontWeight={800} textAnchor="middle" fill="#5a2d0c">
        TREK
      </text>
    </g>
  );
}

function Gift() {
  return (
    <g>
      <rect x={2} y={14} width={54} height={32} rx={3} fill="#d42f3a" />
      <rect x={0} y={10} width={58} height={9} rx={2} fill="#b8212c" />
      <rect x={25} y={10} width={8} height={36} fill="#ffc94d" />
      <path d="M29 10 q-14 -14 -16 -4 q2 6 16 4z M29 10 q14 -14 16 -4 q-2 6 -16 4z" fill="#ffc94d" />
    </g>
  );
}

function Tree() {
  return (
    <g>
      <rect x={31} y={96} width={10} height={16} fill="#8b5a2b" />
      <path d="M36 14 L66 98 H6Z" fill="#1f7a4d" />
      <path d="M36 14 L58 66 H14Z" fill="#2a9560" />
      <path d="M36 14 L50 42 H22Z" fill="#35ad70" />
      <path d="M12 86 q24 -10 50 -4 M18 62 q18 -8 38 -2" fill="none" stroke="#ffc94d" strokeWidth={2} />
      {[
        [22, 80, "#d42f3a"],
        [46, 74, "#6fb3ff"],
        [30, 56, "#ffc94d"],
        [44, 50, "#d42f3a"],
        [56, 90, "#ffc94d"],
      ].map(([x, y, c]) => (
        <circle key={`${x}-${y}`} cx={x as number} cy={y as number} r={3.4} fill={c as string} />
      ))}
      <path className="goat-star" d="M36 2 l3.5 7 7.5 1 -5.5 5 1.5 7.5 -7 -3.8 -7 3.8 1.5 -7.5 -5.5 -5 7.5 -1z" fill="#ffd93b" />
    </g>
  );
}

function Hangboard() {
  return (
    <g>
      <rect x={4} y={6} width={7} height={118} rx={2} fill="#8b5a2b" />
      <rect x={81} y={6} width={7} height={118} rx={2} fill="#8b5a2b" />
      <rect x={0} y={8} width={92} height={16} rx={4} fill="#c98f52" stroke="#8b5a2b" strokeWidth={1.5} />
      {[14, 30, 54, 70].map((x) => (
        <rect key={x} x={x} y={14} width={10} height={5} rx={2} fill="#7a4a1f" />
      ))}
      <text x={46} y={32} fontSize={6} fontWeight={700} textAnchor="middle" fill="#ffc94d">
        20mm
      </text>
    </g>
  );
}
