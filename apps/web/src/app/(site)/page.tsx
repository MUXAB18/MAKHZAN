import Link from 'next/link';
import { AppButton } from '@/components/marketing/AppButton';
import { FeatureGrid, Section } from '@/components/marketing/Section';
import { siteConfig } from '@/config/site';

const steps = [
  {
    title: '1. Register your business',
    text: 'Create an account in the Buyer or Supplier app and set up your business profile.',
  },
  {
    title: '2. Get verified',
    text: 'Submit your business documents. Our team reviews them so everyone trades with verified counterparties.',
  },
  {
    title: '3. Trade with confidence',
    text: 'Once verified, you can work with the other side of the marketplace. Product listings, requests and orders are being built.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
        <p className="text-sm font-semibold uppercase tracking-wider text-leaf-500">
          B2B agri trade
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight text-forest-950 sm:text-6xl">
          From Pakistani farms to Gulf wholesale buyers.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-slate-600">{siteConfig.description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <AppButton role="buyer" />
          <AppButton role="supplier" />
        </div>
      </section>

      <Section eyebrow="How it works" title="Verified businesses on both sides">
        <FeatureGrid items={steps} />
      </Section>

      <Section title="Two apps, one marketplace">
        <div className="grid gap-4 sm:grid-cols-2">
          <Link
            href="/for-buyers"
            className="rounded-3xl bg-white p-8 shadow-sm transition-shadow hover:shadow-md"
          >
            <h3 className="text-xl font-semibold text-forest-900">For buyers</h3>
            <p className="mt-2 text-slate-600">
              International wholesale buyers sourcing agricultural commodities.
            </p>
          </Link>
          <Link
            href="/for-suppliers"
            className="rounded-3xl bg-white p-8 shadow-sm transition-shadow hover:shadow-md"
          >
            <h3 className="text-xl font-semibold text-forest-900">For suppliers</h3>
            <p className="mt-2 text-slate-600">
              Pakistani suppliers and exporters selling to international buyers.
            </p>
          </Link>
        </div>
      </Section>
    </>
  );
}
