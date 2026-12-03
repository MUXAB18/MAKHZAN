import type { ReactNode } from 'react';
import { Label } from './label';

export interface FormFieldProps {
  /** The `id` of the control inside `children`. */
  htmlFor: string;
  label: string;
  required?: boolean;
  hint?: string;
  /** Validation message; render it from `fieldErrors()` of @makhzan/validators. */
  error?: string;
  children: ReactNode;
}

/** Label + control + hint/error layout. The control must set `id={htmlFor}` and, for errors, `aria-describedby={`${htmlFor}-error`}`. */
export function FormField({ htmlFor, label, required, hint, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required ? <span className="text-danger-600"> *</span> : null}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm text-danger-700">
          {error}
        </p>
      ) : hint ? (
        <p className="text-sm text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
