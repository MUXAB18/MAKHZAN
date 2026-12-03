import { baseUrlSchema, parseEnv } from '@makhzan/validators';
import { z } from 'zod';

const schema = z.object({
  apiUrl: baseUrlSchema.default('http://localhost:4000'),
});

/**
 * Public (browser-visible) configuration, validated once at startup. Each NEXT_PUBLIC_* variable
 * is referenced literally so Next can inline it. Never put secrets here.
 */
export const env = parseEnv(
  schema,
  { apiUrl: process.env.NEXT_PUBLIC_API_URL },
  'admin environment',
);
