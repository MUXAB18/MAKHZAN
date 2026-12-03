import type { Metadata } from 'next';
import Link from 'next/link';
import { forgotPasswordAction } from '@/actions/auth';
import { ForgotPasswordForm } from '@/components/forms/ForgotPasswordForm';
import { AuthShell } from '@/components/layout/AuthShell';

export const metadata: Metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your work email and we will send you a reset link."
      footer={
        <Link href="/login" className="font-semibold text-forest-800 hover:underline">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm action={forgotPasswordAction} />
    </AuthShell>
  );
}
