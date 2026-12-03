import { cn } from '../lib/cn';

const tones: Record<string, string> = {
  ACTIVE: 'bg-success-50 text-success-700',
  VERIFIED: 'bg-success-50 text-success-700',
  APPROVED: 'bg-success-50 text-success-700',
  PENDING: 'bg-warning-50 text-warning-700',
  PENDING_VERIFICATION: 'bg-warning-50 text-warning-700',
  PENDING_REVIEW: 'bg-warning-50 text-warning-700',
  UNDER_REVIEW: 'bg-brand-100 text-forest-900',
  INVITED: 'bg-brand-100 text-forest-900',
  NOT_SUBMITTED: 'bg-slate-100 text-slate-600',
  REJECTED: 'bg-danger-50 text-danger-700',
  SUSPENDED: 'bg-danger-50 text-danger-700',
  DISABLED: 'bg-slate-100 text-slate-600',
  EXPIRED: 'bg-slate-100 text-slate-600',
};

const label = (status: string) =>
  status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');

/** Coloured pill for any user / business / document status value. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[status] ?? 'bg-slate-100 text-slate-700',
        className,
      )}
    >
      {label(status)}
    </span>
  );
}
