import type { Metadata } from 'next';
import { AppButton } from '@/components/marketing/AppButton';
import { FeatureGrid, Section } from '@/components/marketing/Section';

export const metadata: Metadata = {
  title: 'For suppliers',
  description: 'Reach international wholesale buyers as a verified Pakistani supplier or exporter.',
  alternates: { canonical: '/for-suppliers' },
};

export default function ForSuppliersPage() {
  return (
    <>
      <Section eyebrow="For suppliers" title="Reach international wholesale buyers">
        <p className="max-w-2xl text-lg text-slate-600">
          Makhzan Supplier is for Pakistani suppliers and exporters who want to be found and trusted
          by buyers abroad, starting with the Gulf.
        </p>
        <div className="mt-8">
          <AppButton role="supplier" />
        </div>
      </Section>
      <Section title="What you get">
        <FeatureGrid
          items={[
            {
              title: 'A verified profile',
              text: 'Register your business, submit documents and earn a verified badge after review.',
            },
            {
              title: 'Your business, your team',
              text: 'Invite colleagues and control who can act for your business.',
            },
            {
              title: 'More coming',
              text: 'Product listings, quotations and order management are on the roadmap.',
            },
          ]}
        />
      </Section>
    </>
  );
}
