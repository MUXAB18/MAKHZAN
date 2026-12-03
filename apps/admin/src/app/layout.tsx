import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { adminConfig } from '@/config/site';
import './globals.css';

export const metadata: Metadata = {
  title: { default: adminConfig.name, template: `%s | ${adminConfig.name}` },
  description: adminConfig.description,
  // Internal console: never index.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-canvas text-slate-900 antialiased">{children}</body>
    </html>
  );
}
