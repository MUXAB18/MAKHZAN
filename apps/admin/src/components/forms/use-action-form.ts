'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState, useTransition } from 'react';
import {
  useForm,
  type DefaultValues,
  type FieldValues,
  type Resolver,
  type UseFormReturn,
} from 'react-hook-form';
import type { ZodType } from 'zod';
import type { ActionResult } from '@/actions/result';

interface Options<T extends FieldValues> {
  schema: ZodType;
  defaultValues: DefaultValues<T>;
  /** A server action (or any async function) receiving the validated-on-the-client values. */
  action: (values: T) => Promise<ActionResult>;
  onSuccess?: (result: Extract<ActionResult, { ok: true }>, values: T) => void;
}

export interface ActionForm<T extends FieldValues> {
  form: UseFormReturn<T>;
  /** Pass to `<form onSubmit>`. */
  submit: (event?: React.BaseSyntheticEvent) => Promise<void>;
  pending: boolean;
  result: ActionResult | null;
}

/**
 * react-hook-form + the shared Zod schema on the client (instant feedback), the server action on
 * submit (which validates again: the browser is never trusted). Server field errors are placed on
 * their fields; everything else is exposed as `result`.
 */
export function useActionForm<T extends FieldValues>({
  schema,
  defaultValues,
  action,
  onSuccess,
}: Options<T>): ActionForm<T> {
  const form = useForm<T>({
    resolver: zodResolver(schema as never) as unknown as Resolver<T>,
    defaultValues,
    mode: 'onTouched',
  });
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);

  const submit = form.handleSubmit((values) => {
    setResult(null);
    startTransition(async () => {
      const outcome = await action(values);
      setResult(outcome);
      if (outcome.ok) {
        onSuccess?.(outcome, values);
      } else {
        for (const [field, message] of Object.entries(outcome.fieldErrors ?? {})) {
          if (field in values) form.setError(field as never, { type: 'server', message });
        }
      }
    });
  });

  return { form, submit, pending, result };
}
