import { useId, type ComponentProps, type ReactNode } from 'react';

export interface CheckboxFieldProps extends Omit<ComponentProps<'input'>, 'type' | 'id'> {
  /** Label content; may contain links (e.g. to the terms). */
  children: ReactNode;
  error?: string;
}

export function CheckboxField({ children, error, className, ...props }: CheckboxFieldProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 accent-forest-800 focus-visible:outline-2 focus-visible:outline-forest-800"
          {...props}
        />
        <label htmlFor={id} className="text-sm leading-snug text-ink">
          {children}
        </label>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
