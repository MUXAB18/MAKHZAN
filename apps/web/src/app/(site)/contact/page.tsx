import type { Metadata } from 'next';
import { Section } from '@/components/marketing/Section';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Get in touch with the Makhzan team.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  const email = siteConfig.contactEmail;
  return (
    <Section eyebrow="Contact" title="Talk to the Makhzan team">
      {email ? (
        <p className="text-lg text-slate-600">
          Email us at{' '}
          <a href={`mailto:${email}`} className="font-semibold text-forest-800 underline">
            {email}
          </a>
          .
        </p>
      ) : (
        <p className="text-lg text-slate-600">Contact details are coming soon.</p>
      )}
    </Section>
  );
}
