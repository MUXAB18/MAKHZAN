'use client';

import { Button, type ButtonVariant } from '@makhzan/ui';
import { useActionState, useState } from 'react';
import type { ActionResult } from '@/actions/result';

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

interface Props {
  action: Action;
  label: string;
  variant?: ButtonVariant;
  /** Hidden fields posted with the form (ids, operation, target status). */
  fields: Record<string, string>;
  /** When set, a reason box opens before the action runs (required by the API for destructive moves). */
  reasonLabel?: string;
  size?: 'sm' | 'md';
}

/**
 * One staff operation as a button: optionally asks for a reason first, shows the server's answer inline.
 * Plain `<form>` + server action, so it keeps working before hydration finishes.
 */
export function ActionForm({ action, label, variant = 'secondary', fields, reasonLabel, size = 'sm' }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [open, setOpen] = useState(false);

  if (reasonLabel && !open && !state?.ok) {
    return (
      <Button variant={variant} size={size} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }

  return (
    <form action={formAction} className="inline-flex flex-wrap items-center gap-2">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {reasonLabel && !state?.ok ? (
        <input
          name="reason"
          required
          minLength={3}
          maxLength={300}
          autoFocus
          placeholder={reasonLabel}
          aria-label={reasonLabel}
          className="h-8 w-56 rounded-full border border-slate-200 bg-white px-3 text-xs outline-none focus:border-brand-500"
        />
      ) : null}
      {state?.ok ? (
        <span role="status" className="text-xs font-medium text-success-700">
          {state.message}
        </span>
      ) : (
        <Button type="submit" variant={variant} size={size} loading={pending}>
          {reasonLabel ? 'Confirm' : label}
        </Button>
      )}
      {reasonLabel && !state?.ok ? (
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-slate-500 hover:underline">
          Cancel
        </button>
      ) : null}
      {state && !state.ok ? (
        <span role="alert" className="basis-full text-xs text-danger-700">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
