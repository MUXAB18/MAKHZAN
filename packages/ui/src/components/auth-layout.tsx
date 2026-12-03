import type { ReactNode } from 'react';
import { cn } from '../lib/cn';

export interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  /** Brand mark (an app-level `<Image>`), shown above the title. */
  logo?: ReactNode;
  children: ReactNode;
  /** Secondary links below the card ("New here? Create an account"). */
  footer?: ReactNode;
  /** Card width: forms are narrow, role selection is wider. */
  size?: 'md' | 'lg';
}

/** Centered, responsive container shared by every authentication screen of the web apps. */
export function AuthLayout({
  title,
  subtitle,
  logo,
  children,
  footer,
  size = 'md',
}: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className={cn('w-full', size === 'lg' ? 'max-w-2xl' : 'max-w-md')}>
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-forest-950/5 sm:p-8">
          {logo ? <div className="mb-4 flex justify-center">{logo}</div> : null}
          <h1 className="text-center text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle ? <p className="mt-1.5 text-center text-sm text-muted">{subtitle}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-5 text-center text-sm text-muted">{footer}</div> : null}
      </div>
    </main>
  );
}
