import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface RoleCardProps {
  title: string;
  description: string;
  /** Short list of what this role does on Makhzan. */
  points?: string[];
  icon?: ReactNode;
  selected: boolean;
  onSelect: () => void;
}

/** One option of a "what are you?" radio group. Render several inside `role="radiogroup"`. */
export function RoleCard({ title, description, points, icon, selected, onSelect }: RoleCardProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex w-full flex-col gap-2 rounded-2xl border-2 p-5 text-left transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest-800',
        selected
          ? 'border-forest-800 bg-brand-50'
          : 'border-slate-200 bg-white hover:border-forest-800/40',
      )}
    >
      <span className="flex items-center gap-3">
        {icon ? (
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-800 text-white">
            {icon}
          </span>
        ) : null}
        <span className="text-base font-semibold text-ink">{title}</span>
        <span
          aria-hidden="true"
          className={cn(
            'ml-auto grid h-5 w-5 place-items-center rounded-full border-2',
            selected ? 'border-forest-800 bg-forest-800' : 'border-slate-300',
          )}
        >
          {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
        </span>
      </span>
      <span className="text-sm text-muted">{description}</span>
      {points?.length ? (
        <ul className="mt-1 space-y-1 text-sm text-ink">
          {points.map((p) => (
            <li key={p} className="flex gap-2">
              <span aria-hidden="true" className="text-gold-500">
                ●
              </span>
              {p}
            </li>
          ))}
        </ul>
      ) : null}
    </button>
  );
}
