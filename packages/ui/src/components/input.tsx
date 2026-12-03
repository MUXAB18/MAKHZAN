import type { ComponentProps } from 'react';
import { cn } from '../lib/cn';

export interface InputProps extends ComponentProps<'input'> {
  /** Marks the field as failing validation (red border, `aria-invalid`). */
  invalid?: boolean;
}

export function Input({ invalid = false, className, ...props }: InputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        'h-11 w-full rounded-xl border bg-white px-4 text-sm text-ink placeholder:text-muted/70',
        'focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:bg-slate-50',
        invalid
          ? 'border-danger-600 focus-visible:outline-danger-600'
          : 'border-slate-300 focus-visible:outline-forest-800',
        className,
      )}
      {...props}
    />
  );
}
