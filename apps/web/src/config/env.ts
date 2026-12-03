import { baseUrlSchema, parseEnv } from '@makhzan/validators';
import { z } from 'zod';

const optionalUrl = z.preprocess((v) => (v === '' ? undefined : v), baseUrlSchema.optional());
const optionalEmail = z.preprocess((v) => (v === '' ? undefined : v), z.email().optional());

const schema = z.object({
  siteUrl: baseUrlSchema.default('http://localhost:3000'),
  /** Where to get each mobile app (store listing or TestFlight link). Unset = "coming soon". */
  buyerAppUrl: optionalUrl,
  supplierAppUrl: optionalUrl,
  contactEmail: optionalEmail,
});

/**
 * Public (browser-visible) configuration, validated once at startup. Each NEXT_PUBLIC_* variable
 * is referenced literally so Next can inline it. Never put secrets here.
 */
export const env = parseEnv(
  schema,
  {
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    buyerAppUrl: process.env.NEXT_PUBLIC_BUYER_APP_URL,
    supplierAppUrl: process.env.NEXT_PUBLIC_SUPPLIER_APP_URL,
    contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  },
  'web environment',
);
