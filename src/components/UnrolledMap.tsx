import { argmax, NOTE_NAMES } from "../lib/keyProfiles";
import { SEATS, colRoot, norm, seatAngles, type OrbitPoint } from "../lib/torus";

const W = 720;
const H = 170;
const X0 = 46;
const Y0 = 34;
const CW = (W - X0 - 14) / 12;
const CH = 52;

/** The torus cut open: 12 columns around the circle of fifths, major on top, minor below. */
export default function UnrolledMap({ scores, point }: { scores: number[]; point: OrbitPoint | null }) {
  const nz = norm(scores);
  const winner = argmax(scores);
  const phMaj = seatAngles(SEATS[0]).ph;
  // map the current point onto the drawing: theta to a column position, phi to a height
  // between the center of the major row and the center of the minor row
  let px = 0;
  let py = 0;
  if (point) {
    const f = ((point.th / (Math.PI * 2)) % 1 + 1) % 1;
    px = X0 + f * 12 * CW + CW / 2 - 1;
    const g = Math.max(0, Math.min(1, (phMaj - point.ph) / (2 * phMaj)));
    py = Y0 + CH / 2 + g * CH - 1;
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Unrolled key map">
      {Array.from({ length: 12 }, (_, c) => (
        <text key={c} x={X0 + c * CW + CW / 2} y={Y0 - 10} textAnchor="middle" className="svg-dim">
          {NOTE_NAMES[colRoot(c)]}
        </text>
      ))}
      {SEATS.map((s) => {
        const v = nz[s.idx];
        const x = X0 + s.col * CW;
        const y = Y0 + (s.minor ? CH : 0);
        return (
          <g key={s.idx}>
            <rect
              x={x}
              y={y}
              width={CW - 2}
              height={CH - 2}
              rx={3}
              fill={s.minor ? "#d68fb5" : "#e0b45a"}
              fillOpacity={0.06 + v * 0.72}
              stroke={s.idx === winner ? "#ffffff" : "rgba(255,255,255,0.08)"}
              strokeWidth={s.idx === winner ? 1.6 : 0.6}
            />
            <text x={x + (CW - 2) / 2} y={y + CH / 2 + 4} textAnchor="middle" className={v > 0.55 ? "svg-dark" : "svg-dim"}>
              {s.short}
            </text>
          </g>
        );
      })}
      <text x={X0 - 8} y={Y0 + CH / 2 + 3} textAnchor="end" className="svg-faint">major</text>
      <text x={X0 - 8} y={Y0 + CH + CH / 2 + 3} textAnchor="end" className="svg-faint">minor</text>
      {point && <circle cx={px} cy={py} r={6} fill="none" stroke="#fff3e0" strokeWidth={2} />}
      <text x={W / 2} y={H - 8} textAnchor="middle" className="svg-faint">
        left and right edges join (circle of fifths); the top and bottom rows join (major / minor)
      </text>
    </svg>
  );
}
