import { Alert, Button } from '@makhzan/ui';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { loginAction, logoutAction } from '@/actions/auth';
import { LoginForm } from '@/components/forms/LoginForm';
import { AuthShell } from '@/components/layout/AuthShell';
import { getCurrentUser } from '@/lib/auth';
import { isStaff } from '@/lib/staff';

export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

const NOTICES: Record<string, { tone: 'info' | 'success' | 'error'; text: string }> = {
  expired: { tone: 'info', text: 'Your session has ended. Please sign in again.' },
  'signed-out': { tone: 'success', text: 'You have been signed out.' },
  reset: { tone: 'success', text: 'Password updated. Sign in with your new password.' },
  forbidden: { tone: 'error', text: 'This account does not have access to the admin console.' },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user && isStaff(user)) redirect('/');
  const notice = reason ? NOTICES[reason] : undefined;

  return (
    <AuthShell title="Admin console" subtitle="Staff sign-in only.">
      {notice ? (
        <Alert tone={notice.tone} className="mb-4">
          {notice.text}
        </Alert>
      ) : null}
      {user ? (
        // Signed in, but not as staff: explain and offer to switch accounts.
        <form action={logoutAction} className="space-y-3">
          <Alert tone="error">{user.email} is not a staff account.</Alert>
          <Button type="submit" variant="secondary" className="w-full">
            Sign out
          </Button>
        </form>
      ) : (
        <LoginForm action={loginAction} />
      )}
    </AuthShell>
  );
}
