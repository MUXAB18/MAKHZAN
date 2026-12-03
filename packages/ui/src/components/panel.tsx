import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface PanelProps {
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** White dashboard card with a title row. */
export function Panel({ title, action, className, children }: PanelProps) {
  return (
    <section className={cn('rounded-2xl bg-white p-5 shadow-sm', className)}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Outlined pill used for small card actions ("View all", "New"). */
export const pillButton =
  'inline-flex items-center gap-1 rounded-full border border-forest-800 px-3 py-1 text-xs font-medium text-forest-800 transition-colors hover:bg-brand-50';
