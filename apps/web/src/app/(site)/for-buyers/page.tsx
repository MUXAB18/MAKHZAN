import type { Metadata } from 'next';
import { AppButton } from '@/components/marketing/AppButton';
import { FeatureGrid, Section } from '@/components/marketing/Section';

export const metadata: Metadata = {
  title: 'For buyers',
  description: 'Source agricultural goods from verified Pakistani suppliers and exporters.',
  alternates: { canonical: '/for-buyers' },
};

export default function ForBuyersPage() {
  return (
    <>
      <Section eyebrow="For buyers" title="Source from verified Pakistani suppliers">
        <p className="max-w-2xl text-lg text-slate-600">
          Makhzan Buyer is for international wholesale buyers who want a dependable way to find and
          work with agricultural suppliers and exporters in Pakistan.
        </p>
        <div className="mt-8">
          <AppButton role="buyer" />
        </div>
      </Section>
      <Section title="What you get">
        <FeatureGrid
          items={[
            {
              title: 'Verified counterparties',
              text: 'Suppliers submit business documents that our team reviews before they are marked verified.',
            },
            {
              title: 'Your business, your team',
              text: 'Set up a business profile and invite colleagues with owner, admin or member roles.',
            },
            {
              title: 'More coming',
              text: 'Product discovery, purchase requests and quotations are on the roadmap.',
            },
          ]}
        />
      </Section>
    </>
  );
}
