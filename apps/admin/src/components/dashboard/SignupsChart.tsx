interface SignupsChartProps {
  signups: { date: string; count: number }[];
}

const W = 640;
const H = 250;
const PAD = { l: 34, r: 10, t: 16, b: 30 };

const weekday = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' });

/** Smooth curve through the points (Catmull-Rom converted to cubic Béziers). */
function curve(pts: { x: number; y: number }[]): string {
  let d = `M${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Self-contained SVG area chart of new accounts per day, with a marker on the busiest day. */
export function SignupsChart({ signups }: SignupsChartProps) {
  const max = Math.max(4, ...signups.map((s) => s.count));
  const top = Math.ceil(max / 4) * 4;
  const x = (i: number) => PAD.l + (i / Math.max(1, signups.length - 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / top) * (H - PAD.t - PAD.b);
  const pts = signups.map((s, i) => ({ x: x(i), y: y(s.count) }));
  const line = pts.length > 1 ? curve(pts) : '';
  const area = line ? `${line} L${x(signups.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z` : '';
  const peakIdx = signups.reduce((best, s, i) => (s.count > signups[best]!.count ? i : best), 0);
  const peak = signups[peakIdx];
  const ticks = [0, 1, 2, 3, 4].map((n) => (top / 4) * n);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label="New accounts per day over the last 7 days"
    >
      <defs>
        <linearGradient id="signupsFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8cc63f" stopOpacity="0.35" />
          <stop offset="1" stopColor="#8cc63f" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line
            x1={PAD.l}
            x2={W - PAD.r}
            y1={y(t)}
            y2={y(t)}
            stroke="#d9ded6"
            strokeDasharray="3 5"
          />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#94a39a">
            {Math.round(t)}
          </text>
        </g>
      ))}
      {area ? <path d={area} fill="url(#signupsFill)" /> : null}
      {line ? (
        <path
          d={line}
          fill="none"
          stroke="#103a28"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {signups.map((s, i) => (
        <text key={s.date} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a39a">
          {weekday(s.date)}
        </text>
      ))}
      {peak && peak.count > 0 ? (
        <g>
          <line
            x1={pts[peakIdx]!.x}
            x2={pts[peakIdx]!.x}
            y1={pts[peakIdx]!.y}
            y2={y(0)}
            stroke="#103a28"
            strokeOpacity="0.25"
          />
          <circle
            cx={pts[peakIdx]!.x}
            cy={pts[peakIdx]!.y}
            r="5"
            fill="#fff"
            stroke="#103a28"
            strokeWidth="2.5"
          />
          <rect
            x={pts[peakIdx]!.x - 22}
            y={pts[peakIdx]!.y - 36}
            width="44"
            height="24"
            rx="12"
            fill="#103a28"
          />
          <text
            x={pts[peakIdx]!.x}
            y={pts[peakIdx]!.y - 20}
            textAnchor="middle"
            fontSize="12"
            fontWeight="600"
            fill="#fff"
          >
            {peak.count}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
