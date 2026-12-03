import { useId, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../lib/cn';
import { Input } from './input';
import { Label } from './label';

export interface TextFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string;
  /** Validation message (announced to screen readers). */
  error?: string;
  hint?: string;
  /** Element rendered inside the field's right edge (e.g. the password visibility toggle). */
  trailing?: ReactNode;
  id?: string;
}

/**
 * Labelled input with accessible error/hint wiring. Works with react-hook-form's `register()`
 * (`<TextField label="Email" {...register('email')} error={errors.email?.message} />`).
 */
export function TextField({
  label,
  error,
  hint,
  trailing,
  id,
  className,
  required,
  ...props
}: TextFieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={inputId}>
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger-600">
            {' '}
            *
          </span>
        ) : null}
      </Label>
      <div className="relative">
        <Input
          id={inputId}
          invalid={Boolean(error)}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          className={cn(trailing ? 'pr-12' : undefined, className)}
          {...props}
        />
        {trailing ? (
          <div className="absolute inset-y-0 right-2 flex items-center">{trailing}</div>
        ) : null}
      </div>
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="text-sm text-danger-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
