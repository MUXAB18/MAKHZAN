import { opaqueTokenSchema } from '@makhzan/validators';
import { Alert } from '@makhzan/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { resetPasswordAction } from '@/actions/auth';
import { ResetPasswordForm } from '@/components/forms/ResetPasswordForm';
import { AuthShell } from '@/components/layout/AuthShell';

export const metadata: Metadata = { title: 'Choose a new password' };
// The reset token is a credential: keep it out of caches.
export const dynamic = 'force-dynamic';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const valid = opaqueTokenSchema.safeParse(token);

  return (
    <AuthShell
      title="Choose a new password"
      footer={
        <Link href="/login" className="font-semibold text-forest-800 hover:underline">
          Back to sign in
        </Link>
      }
    >
      {valid.success ? (
        <ResetPasswordForm token={valid.data} action={resetPasswordAction} />
      ) : (
        <div className="space-y-3">
          <Alert tone="error">This reset link is missing or malformed.</Alert>
          <Link
            href="/forgot-password"
            className="text-sm font-semibold text-forest-800 hover:underline"
          >
            Request a new link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
