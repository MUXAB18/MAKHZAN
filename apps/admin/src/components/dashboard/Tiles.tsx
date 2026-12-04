import { Icon, type IconName } from '@makhzan/ui';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** Pastel headline tile: label, big number, and a footer slot. */
export function HeroTile({
  label,
  value,
  href,
  footer,
}: {
  label: string;
  value: ReactNode;
  href: string;
  footer?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-40 flex-col justify-between rounded-3xl bg-[#d9ecd0] p-5 transition-transform hover:-translate-y-0.5"
    >
      <p className="text-sm text-forest-800/70">{label}</p>
      <p className="text-5xl font-semibold tracking-tight text-forest-950">{value}</p>
      <div className="text-xs text-forest-900/70">{footer}</div>
    </Link>
  );
}

/** White tile with a thin progress bar. */
export function ProgressTile({
  label,
  value,
  caption,
  done,
  total,
  href,
}: {
  label: string;
  value: ReactNode;
  caption: string;
  done: number;
  total: number;
  href: string;
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <Link
      href={href}
      className="flex min-h-40 flex-col justify-between rounded-3xl bg-white p-5 shadow-sm transition-transform hover:-translate-y-0.5"
    >
      <p className="text-sm text-slate-400">{label}</p>
      <p className="text-5xl font-semibold tracking-tight text-slate-900">{value}</p>
      <div>
        <div className="mb-1.5 flex justify-between text-xs">
          <span className="font-medium text-slate-800">{caption}</span>
          <span className="text-slate-400">{100 - pct}% left</span>
        </div>
        <div className="flex gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-1.5 flex-1 rounded-full ${pct > i * 25 ? 'bg-forest-800' : 'bg-slate-200'}`}
            />
          ))}
        </div>
      </div>
    </Link>
  );
}

/** Dashed outline tile with a gold trend pill. */
export function DashedTile({
  label,
  value,
  unit,
  pill,
  caption,
  href,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  pill: string;
  caption: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-40 flex-col justify-between rounded-3xl border border-dashed border-slate-300 p-5 transition-transform hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <span className="whitespace-nowrap rounded-full bg-gold-400/30 px-2.5 py-0.5 text-xs font-semibold text-gold-500 [color:#8a6417]">
          {pill}
        </span>
      </div>
      <p className="text-5xl font-semibold tracking-tight text-slate-900">
        {value}
        {unit ? <span className="ml-1 text-base font-normal text-slate-500">{unit}</span> : null}
      </p>
      <p className="text-xs text-slate-700">{caption}</p>
    </Link>
  );
}

/** Directory card: icon tile, caption + title, and an overlapping avatar stack with a count. */
export function DirectoryCard({
  icon,
  tint,
  caption,
  title,
  href,
  initials,
  count,
}: {
  icon: IconName;
  tint: string;
  caption: string;
  title: string;
  href: string;
  initials: string[];
  count: number;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm transition-transform hover:-translate-y-0.5"
    >
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-forest-900 ${tint}`}
      >
        <Icon name={icon} size={20} />
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-xs text-slate-400">{caption}</p>
        <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
      </div>
      <div className="flex items-center">
        {initials.slice(0, 2).map((t, i) => (
          <span
            key={`${t}${i}`}
            className="-ml-2 grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-brand-100 text-[10px] font-semibold text-forest-900 first:ml-0"
          >
            {t}
          </span>
        ))}
        <span className="-ml-2 grid h-7 min-w-7 place-items-center rounded-full border-2 border-white bg-[#eceee9] px-1 text-[10px] font-medium text-slate-500">
          {count}
        </span>
      </div>
    </Link>
  );
}
