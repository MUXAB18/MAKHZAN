'use client';

import { loginFormSchema, type LoginFormValues } from '@makhzan/validators';
import { Button, FormError, PasswordField, TextField } from '@makhzan/ui';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/actions/result';
import { useActionForm } from './use-action-form';

export function LoginForm({
  action,
}: {
  action: (values: LoginFormValues) => Promise<ActionResult>;
}) {
  const router = useRouter();
  const { form, submit, pending, result } = useActionForm<LoginFormValues>({
    schema: loginFormSchema,
    defaultValues: { email: '', password: '' },
    action,
    onSuccess: (r) => {
      router.replace(r.redirectTo ?? '/');
      router.refresh();
    },
  });
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField
        label="Work email"
        type="email"
        autoComplete="username"
        inputMode="email"
        required
        {...register('email')}
        error={errors.email?.message}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        required
        {...register('password')}
        error={errors.password?.message}
      />
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="text-sm font-medium text-forest-800 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      <FormError message={result && !result.ok ? result.error : null} />
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
