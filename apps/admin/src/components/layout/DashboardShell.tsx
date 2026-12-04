import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

/** A large soft frame on a grey page: floating header on top, icon rail on the left, content right. */
export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <div className="p-2 sm:p-5">
      <div className="mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-[1480px] flex-col gap-5 rounded-[2.25rem] bg-[#f6f7f4] p-3 shadow-[0_30px_80px_-30px_rgba(16,58,40,0.25)] sm:p-5">
        <Topbar />
        <div className="flex flex-1 flex-col gap-4 lg:flex-row lg:gap-5">
          <Sidebar />
          <main className="min-w-0 flex-1 pb-4">{children}</main>
        </div>
      </div>
    </div>
  );
}
