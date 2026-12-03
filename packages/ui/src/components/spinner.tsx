import { cn } from '../lib/cn';

export interface SpinnerProps {
  size?: 'sm' | 'md';
  className?: string;
  /** Accessible label announced to screen readers. */
  label?: string;
}

export function Spinner({ size = 'md', className, label = 'Loading' }: SpinnerProps) {
  return (
    <svg
      role="status"
      aria-label={label}
      viewBox="0 0 24 24"
      fill="none"
      className={cn('animate-spin', size === 'sm' ? 'h-4 w-4' : 'h-6 w-6', className)}
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
      <path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
