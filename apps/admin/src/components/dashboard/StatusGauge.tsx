import { Panel } from '@makhzan/ui';

const ARC = 'M 20 100 A 80 80 0 0 1 180 100';
const GAP = 1.5;

export interface GaugeSegment {
  label: string;
  value: number;
  color: string;
}

interface StatusGaugeProps {
  title: string;
  centerLabel: string;
  caption: string;
  segments: GaugeSegment[];
}

/** Semi-circle gauge: segments are laid end to end along a 100-unit path, proportional to their value. */
export function StatusGauge({ title, centerLabel, caption, segments }: StatusGaugeProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const arcs = segments.map((s, i) => ({
    ...s,
    len: total === 0 ? 0 : (s.value / total) * 100,
    offset:
      total === 0 ? 0 : (segments.slice(0, i).reduce((sum, p) => sum + p.value, 0) / total) * 100,
  }));

  return (
    <Panel title={title}>
      <div className="relative mx-auto w-full max-w-[260px]">
        <svg
          viewBox="0 0 200 110"
          className="w-full"
          role="img"
          aria-label={`${centerLabel} ${caption}`}
        >
          <path
            d={ARC}
            pathLength={100}
            fill="none"
            stroke="#e5ede6"
            strokeWidth={22}
            strokeLinecap="round"
          />
          {arcs
            .filter((a) => a.len > 0)
            .map((a) => (
              <path
                key={a.label}
                d={ARC}
                pathLength={100}
                fill="none"
                stroke={a.color}
                strokeWidth={22}
                strokeLinecap="round"
                strokeDasharray={`${Math.max(a.len - GAP, 0.1)} 100`}
                strokeDashoffset={-a.offset}
              />
            ))}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <p className="text-3xl font-semibold text-slate-900">{centerLabel}</p>
          <p className="text-[11px] text-slate-400">{caption}</p>
        </div>
      </div>
      <ul className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.label} · {s.value}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
