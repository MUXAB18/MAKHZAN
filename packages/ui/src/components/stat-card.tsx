import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Icon } from './icon';

export interface StatCardProps {
  label: string;
  value: number | string;
  hint: string;
  /** Dark green filled variant (use for the headline number). */
  primary?: boolean;
  /** Wraps the card in a link/anchor-like element when provided (e.g. a Next `Link`). */
  as?: (props: { className: string; children: ReactNode }) => ReactNode;
}

export function StatCard({ label, value, hint, primary = false, as }: StatCardProps) {
  const className = cn(
    'block rounded-2xl p-5 shadow-sm',
    primary
      ? 'bg-gradient-to-br from-forest-950 via-forest-900 to-forest-700 text-white'
      : 'bg-white text-slate-900',
  );
  const body = (
    <>
      <div className="flex items-start justify-between">
        <p className={cn('text-sm font-medium', primary ? 'text-white/90' : 'text-slate-700')}>
          {label}
        </p>
        <span
          className={cn(
            'grid h-8 w-8 place-items-center rounded-full',
            primary ? 'bg-white text-forest-900' : 'border border-slate-300 text-slate-600',
          )}
        >
          <Icon name="arrow" size={14} />
        </span>
      </div>
      <p className="mt-3 text-5xl font-semibold tracking-tight">{value}</p>
      <p className={cn('mt-2 text-xs', primary ? 'text-white/70' : 'text-slate-400')}>{hint}</p>
    </>
  );
  return as ? as({ className, children: body }) : <div className={className}>{body}</div>;
}
