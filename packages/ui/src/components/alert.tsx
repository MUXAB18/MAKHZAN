import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export type AlertTone = 'error' | 'success' | 'info';

const tones: Record<AlertTone, string> = {
  error: 'border-danger-600/30 bg-danger-50 text-danger-700',
  success: 'border-success-600/30 bg-success-50 text-success-700',
  info: 'border-forest-800/20 bg-brand-50 text-forest-900',
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  className?: string;
}

/** Inline feedback. Errors are announced immediately (`role="alert"`), the rest politely (`role="status"`). */
export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-xl border px-4 py-3 text-sm', tones[tone], className)}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      {children ? <div className={title ? 'mt-0.5' : undefined}>{children}</div> : null}
    </div>
  );
}

/** Form-level error (server/network errors that belong to no single field). Renders nothing when empty. */
export function FormError({ message }: { message?: string | null }) {
  return message ? <Alert tone="error">{message}</Alert> : null;
}

export function SuccessMessage({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <Alert tone="success" title={title}>
      {children}
    </Alert>
  );
}
