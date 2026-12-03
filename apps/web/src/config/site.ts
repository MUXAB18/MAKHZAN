import { APP_NAME } from '@makhzan/shared';
import { env } from './env';

export const siteConfig = {
  name: APP_NAME,
  url: env.siteUrl,
  description:
    'B2B agricultural export marketplace connecting Pakistani suppliers and exporters with international wholesale buyers.',
  locale: 'en',
  contactEmail: env.contactEmail,
  apps: {
    buyer: { name: 'Makhzan Buyer', url: env.buyerAppUrl },
    supplier: { name: 'Makhzan Supplier', url: env.supplierAppUrl },
  },
  nav: [
    { href: '/for-buyers', label: 'For buyers' },
    { href: '/for-suppliers', label: 'For suppliers' },
    { href: '/contact', label: 'Contact' },
  ],
  /** Public, indexable routes. Keep in sync with real pages; consumed by sitemap.ts. */
  routes: ['/', '/for-buyers', '/for-suppliers', '/contact'],
} as const;
