import type { ReactNode } from 'react';
import { DashboardShell } from '@/components/layout';
import { requireUser } from '@/lib/auth';

// Everything below reads the signed-in user's session, so nothing is prerendered.
export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  await requireUser();
  return <DashboardShell>{children}</DashboardShell>;
}
