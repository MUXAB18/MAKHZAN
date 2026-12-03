import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/** Layout foundation shared by every dashboard page. */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen gap-4 p-3 sm:p-4">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <Topbar />
        <main className="flex-1 rounded-3xl bg-white/60 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
