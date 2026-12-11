/**
 * A string of twinkling Christmas lights. Each cell draws one dip of the wire
 * with a bulb hanging from it; the row is cut off at the page edge.
 */
export function Garland() {
  return (
    <div className="garland" aria-hidden>
      {Array.from({ length: 48 }, (_, i) => (
        <div key={i} className="garland-cell">
          <svg viewBox="0 0 56 22" preserveAspectRatio="none">
            <path d="M0 4 Q28 22 56 4" fill="none" stroke="#24304f" strokeWidth="2" />
          </svg>
          <span className="bulb" />
        </div>
      ))}
    </div>
  );
}
