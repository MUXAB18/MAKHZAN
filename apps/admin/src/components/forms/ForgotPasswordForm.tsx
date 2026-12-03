'use client';

import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from '@makhzan/validators';
import { Button, FormError, SuccessMessage, TextField } from '@makhzan/ui';
import type { ActionResult } from '@/actions/result';
import { useActionForm } from './use-action-form';

export function ForgotPasswordForm({
  action,
}: {
  action: (values: ForgotPasswordFormValues) => Promise<ActionResult>;
}) {
  const { form, submit, pending, result } = useActionForm<ForgotPasswordFormValues>({
    schema: forgotPasswordFormSchema,
    defaultValues: { email: '' },
    action,
  });
  const {
    register,
    formState: { errors },
  } = form;

  if (result?.ok) {
    return <SuccessMessage title="Check your inbox">{result.message}</SuccessMessage>;
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        {...register('email')}
        error={errors.email?.message}
      />
      <FormError message={result && !result.ok ? result.error : null} />
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {pending ? 'Sending…' : 'Send reset link'}
      </Button>
    </form>
  );
}
