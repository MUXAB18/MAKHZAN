import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

/** Horizontally scrollable table with the dashboard styling. */
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table className={cn('w-full border-collapse text-left text-sm', className)} {...props} />
    </div>
  );
}

export function Th({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      className={cn(
        'whitespace-nowrap border-b border-slate-100 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400',
        className,
      )}
      {...props}
    />
  );
}

export function Td({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      className={cn('border-b border-slate-50 px-3 py-3 align-middle text-slate-700', className)}
      {...props}
    />
  );
}

export function EmptyState({ children }: { children: string }) {
  return <p className="py-8 text-center text-sm text-slate-400">{children}</p>;
}
