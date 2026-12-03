import type { Metadata } from 'next';
import { AppButton } from '@/components/marketing/AppButton';
import { Section } from '@/components/marketing/Section';

// Emailed links land here. The apps accept the code, so this page just hands it over.
export const metadata: Metadata = {
  title: 'Reset your password',
  robots: { index: false, follow: false },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const code = typeof token === 'string' ? token : undefined;
  return (
    <Section title="Reset your password">
      <p className="max-w-xl text-slate-600">
        Open the Makhzan app, choose Forgot password, and enter this code on the reset screen.
      </p>
      {code ? (
        <p
          aria-label="Your code"
          className="mt-4 max-w-xl break-all rounded-2xl bg-white p-4 font-mono text-sm text-forest-900 shadow-sm select-all"
        >
          {code}
        </p>
      ) : (
        <p className="mt-4 text-slate-500">
          This link is missing its code. Request a new email from the app.
        </p>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <AppButton role="buyer" />
        <AppButton role="supplier" />
      </div>
    </Section>
  );
}
