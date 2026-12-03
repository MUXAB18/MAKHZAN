import { z } from 'zod';

export const nodeEnvSchema = z.enum(['development', 'test', 'production']).default('development');

export const portSchema = z.coerce.number().int().min(1).max(65535);

/** Comma-separated string -> trimmed, non-empty array (e.g. CORS_ORIGINS). Empty/undefined -> []. */
export const commaSeparatedList = z
  .string()
  .default('')
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  );

/** URL with any trailing slashes removed, so path joining is predictable. */
export const baseUrlSchema = z.url().transform((value) => value.replace(/\/+$/, ''));

/**
 * Validates an environment object and fails fast with a readable list of every problem.
 * Never echoes values (they may be secrets), only variable names and messages.
 */
export function parseEnv<S extends z.ZodType>(
  schema: S,
  raw: Record<string, unknown>,
  name = 'environment',
): z.output<S> {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;

  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid ${name} configuration:\n${issues}`);
}

/** "true"/"false" (case-insensitive) -> boolean. Anything else is rejected, so typos fail fast. */
export const booleanFromString = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.enum(['true', 'false']))
  .transform((value) => value === 'true');
