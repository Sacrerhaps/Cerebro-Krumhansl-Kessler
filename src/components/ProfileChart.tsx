import { argmax, keyName, NOTE_NAMES } from "../lib/keyProfiles";
import { SEATS, colRoot } from "../lib/torus";

const W = 720;
const H = 190;
const X0 = 46;
const Y0 = 16;
const PH = 120;
const CW = (W - X0 - 14) / 12;

/** The 24 raw scores as two lines over the circle of fifths, plus the top five as numbers. */
export default function ProfileChart({ scores }: { scores: number[] }) {
  const winner = argmax(scores);
  const mn = Math.min(...scores);
  const mx = Math.max(...scores);
  const ys = (s: number) => Y0 + PH - ((s - mn) / (mx - mn || 1)) * PH;
  const line = (minor: boolean) =>
    Array.from({ length: 12 }, (_, c) => {
      const seat = SEATS.find((s) => s.minor === minor && s.col === c)!;
      return `${X0 + c * CW + CW / 2},${ys(scores[seat.idx])}`;
    }).join(" ");
  const top = scores
    .map((score, idx) => ({ idx, score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Key scores">
        {[mn, (mn + mx) / 2, mx].map((v, i) => (
          <g key={i}>
            <line x1={X0} y1={ys(v)} x2={W - 14} y2={ys(v)} stroke="rgba(255,255,255,0.07)" strokeDasharray="2 5" />
            <text x={X0 - 6} y={ys(v) + 3} textAnchor="end" className="svg-faint">{v.toFixed(2)}</text>
          </g>
        ))}
        {Array.from({ length: 12 }, (_, c) => (
          <text key={c} x={X0 + c * CW + CW / 2} y={Y0 + PH + 16} textAnchor="middle" className="svg-dim">
            {NOTE_NAMES[colRoot(c)]}
          </text>
        ))}
        <polyline points={line(false)} fill="none" stroke="#e0b45a" strokeWidth={1.6} strokeOpacity={0.85} />
        <polyline points={line(true)} fill="none" stroke="#d68fb5" strokeWidth={1.6} strokeOpacity={0.85} />
        {SEATS.map((s) => (
          <circle
            key={s.idx}
            cx={X0 + s.col * CW + CW / 2}
            cy={ys(scores[s.idx])}
            r={s.idx === winner ? 4.5 : 2.2}
            fill={s.idx === winner ? "#ffffff" : s.minor ? "#d68fb5" : "#e0b45a"}
          />
        ))}
        <text x={W - 14} y={Y0 + 4} textAnchor="end" fill="#e0b45a" className="svg-label">major</text>
        <text x={W - 14} y={Y0 + 18} textAnchor="end" fill="#d68fb5" className="svg-label">minor</text>
      </svg>
      <div className="top5">
        {top.map((t, i) => (
          <span key={t.idx} className={i === 0 ? "first" : ""}>
            {i + 1}. {keyName(t.idx)} {t.score.toFixed(3)}
          </span>
        ))}
      </div>
    </div>
  );
}
