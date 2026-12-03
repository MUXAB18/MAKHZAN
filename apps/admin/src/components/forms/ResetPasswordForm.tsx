'use client';

import { resetPasswordFormSchema, type ResetPasswordFormValues } from '@makhzan/validators';
import { Button, FormError, PasswordField } from '@makhzan/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/actions/result';
import { useActionForm } from './use-action-form';

export function ResetPasswordForm({
  token,
  action,
}: {
  token: string;
  action: (values: ResetPasswordFormValues) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const { form, submit, pending, result } = useActionForm<ResetPasswordFormValues>({
    schema: resetPasswordFormSchema,
    defaultValues: { token, password: '', confirmPassword: '' },
    action,
    onSuccess: (r) => router.replace(r.redirectTo ?? '/login'),
  });
  const {
    register,
    formState: { errors },
  } = form;
  const failed = result && !result.ok ? result : null;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <input type="hidden" {...register('token')} />
      <PasswordField
        label="New password"
        autoComplete="new-password"
        required
        hint="At least 10 characters, with a letter and a number."
        {...register('password')}
        error={errors.password?.message}
      />
      <PasswordField
        label="Confirm new password"
        autoComplete="new-password"
        required
        {...register('confirmPassword')}
        error={errors.confirmPassword?.message}
      />
      <FormError message={failed?.error} />
      {failed?.kind === 'validation' && failed.error?.includes('reset link') ? (
        <p className="text-sm">
          <Link href="/forgot-password" className="font-semibold text-forest-800 hover:underline">
            Request a new link
          </Link>
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {pending ? 'Saving…' : 'Set new password'}
      </Button>
    </form>
  );
}
