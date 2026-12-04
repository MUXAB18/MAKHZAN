import {
  baseUrlSchema,
  booleanFromString,
  commaSeparatedList,
  nodeEnvSchema,
  parseEnv,
  portSchema,
} from '@makhzan/validators';
import { z } from 'zod';

const positiveInt = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

/** `false` | `true` | number of proxy hops, as accepted by Express' "trust proxy". */
const trustProxy = z
  .string()
  .trim()
  .default('false')
  .transform((value, ctx): boolean | number => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    const hops = Number(value);
    if (Number.isInteger(hops) && hops >= 1 && hops <= 10) return hops;
    ctx.addIssue({ code: 'custom', message: 'Must be "true", "false" or a number of hops (1-10)' });
    return z.NEVER;
  });

const envSchema = z
  .object({
    NODE_ENV: nodeEnvSchema,
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    API_PORT: portSchema.default(4000),
    CORS_ORIGINS: commaSeparatedList,
    TRUST_PROXY: trustProxy,

    // --- Authentication ---
    /** HS256 signing key for access tokens. Generate with `openssl rand -base64 48`. */
    JWT_ACCESS_SECRET: z
      .string({ error: 'JWT_ACCESS_SECRET is required' })
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL_SECONDS: positiveInt(60, 3600).default(900),
    REFRESH_TOKEN_TTL_DAYS: positiveInt(1, 90).default(30),
    EMAIL_VERIFICATION_TTL_HOURS: positiveInt(1, 168).default(24),
    PASSWORD_RESET_TTL_MINUTES: positiveInt(5, 1440).default(60),
    /** Rate limiting may only be disabled outside production (tests). */
    RATE_LIMIT_ENABLED: booleanFromString.default(true),

    // --- Email (provider interface; `none` until an SMTP server is configured) ---
    EMAIL_PROVIDER: z.enum(['none', 'smtp']).default('none'),
    /** Public web app origin used to build links in emails, e.g. https://makhzan.example */
    APP_BASE_URL: baseUrlSchema.default('http://localhost:3000'),
    EMAIL_FROM: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: positiveInt(1, 65535).optional(),
    SMTP_SECURE: booleanFromString.optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),

    // --- Google sign-in (optional). Comma-separated OAuth client IDs whose ID tokens are accepted. ---
    GOOGLE_CLIENT_IDS: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.RATE_LIMIT_ENABLED) {
      ctx.addIssue({
        code: 'custom',
        path: ['RATE_LIMIT_ENABLED'],
        message: 'Cannot be disabled in production',
      });
    }
    if (env.EMAIL_PROVIDER === 'smtp') {
      for (const key of ['EMAIL_FROM', 'SMTP_HOST', 'SMTP_PORT'] as const) {
        if (!env[key]) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `Required when EMAIL_PROVIDER=smtp`,
          });
        }
      }
      if (Boolean(env.SMTP_USER) !== Boolean(env.SMTP_PASSWORD)) {
        ctx.addIssue({
          code: 'custom',
          path: ['SMTP_USER'],
          message: 'SMTP_USER and SMTP_PASSWORD must be set together',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: fails fast at boot with a readable list of invalid variables. */
export function validateEnv(raw: Record<string, unknown>): Env {
  // `KEY=` lines (as in .env.example) arrive as empty strings; treat them as "not set".
  const present = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== ''));
  return parseEnv(envSchema, present, 'API environment');
}
