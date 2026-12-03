import { baseUrlSchema, parseEnv } from '@makhzan/validators';
import { z } from 'zod';

const schema = z.object({
  apiUrl: baseUrlSchema.default('http://localhost:4000'),
});

/**
 * Public runtime configuration, validated at startup. Expo inlines `process.env.EXPO_PUBLIC_*`
 * at bundle time, so each variable is referenced literally. Everything here ships inside the
 * app: never add secrets.
 */
export const env = parseEnv(
  schema,
  { apiUrl: process.env.EXPO_PUBLIC_API_URL },
  'mobile environment',
);
