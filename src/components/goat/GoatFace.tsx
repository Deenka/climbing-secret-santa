/**
 * A big front-on mountain goat face for the "stare" trick: long white face,
 * black horns, Santa hat, and two spiral eyes that swirl through colours.
 */

function SpiralEye({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={21} fill="#1d1a18" />
      <circle cx={cx} cy={cy} r={18} className="goat-hypno-iris" />
      <g className="goat-hypno-spin" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        <path
          d={`M${cx} ${cy} m0 -2 a2 2 0 1 1 -2 2 a5 5 0 0 1 5 -5 a8 8 0 0 1 8 8 a11 11 0 0 1 -11 11 a14 14 0 0 1 -14 -14 a16.5 16.5 0 0 1 16.5 -16.5`}
          fill="none"
          stroke="#1d1a18"
          strokeWidth={3.2}
          strokeLinecap="round"
        />
      </g>
      <circle cx={cx - 7} cy={cy - 8} r={3} fill="#fff" opacity={0.85} />
    </g>
  );
}

export function GoatFace() {
  return (
    <svg viewBox="0 0 200 230" width="200" height="230" aria-hidden style={{ overflow: "visible" }}>
      {/* Horns */}
      <path d="M62 56 Q50 14 70 -6 Q66 26 78 54z" fill="#1d1a18" />
      <path d="M138 56 Q150 14 130 -6 Q134 26 122 54z" fill="#1d1a18" />
      {/* Ears */}
      <path d="M58 78 Q20 62 8 80 Q30 96 62 92z" fill="#fbf8f1" stroke="#e2d9c6" strokeWidth={2} />
      <path d="M142 78 Q180 62 192 80 Q170 96 138 92z" fill="#fbf8f1" stroke="#e2d9c6" strokeWidth={2} />
      {/* Long face and shaggy cheeks */}
      <path
        d="M100 36 Q150 38 156 92 Q158 140 136 178 Q122 204 100 208 Q78 204 64 178 Q42 140 44 92 Q50 38 100 36z"
        fill="#fbf8f1"
        stroke="#e2d9c6"
        strokeWidth={2}
      />
      <path d="M52 120 q-8 10 -2 22 M148 120 q8 10 2 22 M70 60 q8 -6 16 0 M114 60 q8 -6 16 0" fill="none" stroke="#cfc3a9" strokeWidth={2} />
      {/* Beard */}
      <path d="M84 196 Q92 240 100 232 Q108 240 116 196z" fill="#fbf8f1" stroke="#e2d9c6" strokeWidth={2} />
      {/* Nose and mouth */}
      <path d="M86 176 Q100 166 114 176 Q110 188 100 188 Q90 188 86 176z" fill="#1d1a18" />
      <path d="M92 196 Q100 202 108 196" fill="none" stroke="#cfc3a9" strokeWidth={2} strokeLinecap="round" />

      <SpiralEye cx={74} cy={108} />
      <SpiralEye cx={126} cy={108} />

      {/* Santa hat between the horns */}
      <path d="M66 52 Q78 0 128 10 Q118 26 134 52z" fill="#d42f3a" />
      <path d="M128 10 Q150 12 156 30" fill="none" stroke="#d42f3a" strokeWidth={12} strokeLinecap="round" />
      <circle cx={158} cy={34} r={10} fill="#fff" />
      <rect x={60} y={46} width={80} height={14} rx={7} fill="#fff" />
    </svg>
  );
}
