import type { ReactNode } from 'react';

export interface PageShellProps {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}

/** Minimal centered page layout shared by the web and admin apps. */
export function PageShell({ title, subtitle, children }: PageShellProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight text-emerald-900">{title}</h1>
      {subtitle ? <p className="text-lg text-slate-600">{subtitle}</p> : null}
      {children}
    </main>
  );
}
