import { Panel } from '@makhzan/ui';

interface SignupsChartProps {
  signups: { date: string; count: number }[];
}

const weekday = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en', { weekday: 'narrow', timeZone: 'UTC' });

export function SignupsChart({ signups }: SignupsChartProps) {
  const max = Math.max(1, ...signups.map((s) => s.count));
  const total = signups.reduce((sum, s) => sum + s.count, 0);

  return (
    <Panel
      title="New accounts · last 7 days"
      action={<span className="text-xs text-slate-400">{total} total</span>}
    >
      <div className="flex h-40 items-end justify-between gap-2">
        {signups.map((s, i) => {
          const today = i === signups.length - 1;
          const tone = s.count === 0 ? 'hatch' : today ? 'bg-forest-900' : 'bg-forest-700';
          return (
            <div
              key={s.date}
              className="flex h-full flex-1 flex-col items-center justify-end gap-2"
            >
              <div className="relative flex w-full max-w-9 flex-1 items-end">
                {s.count > 0 ? (
                  <span className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-full border border-leaf-400 bg-white px-1.5 text-[9px] font-medium text-forest-800">
                    {s.count}
                  </span>
                ) : null}
                <div
                  className={`w-full rounded-full ${tone}`}
                  style={{ height: `${s.count === 0 ? 35 : Math.max(18, (s.count / max) * 100)}%` }}
                />
              </div>
              <span className="text-[11px] text-slate-400">{weekday(s.date)}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
