import { z } from 'zod';
import { emailSchema, phoneSchema } from './common';

/**
 * Building blocks for form schemas. HTML forms submit empty inputs as `''`; these helpers treat
 * that as "not provided" so optional fields validate the same on web and mobile.
 */
export function requiredText(
  label: string,
  { min = 1, max = 200 }: { min?: number; max?: number } = {},
) {
  return z
    .string({ error: `${label} is required` })
    .trim()
    .min(min, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);
}

export function optionalText(label: string, max = 200) {
  return z.preprocess(emptyToUndefined, requiredText(label, { max }).optional());
}

/** Wraps a schema so `''`/`null` become `undefined` before validation. */
export function optionalField<T extends z.ZodType>(schema: T) {
  return z.preprocess(emptyToUndefined, schema.optional());
}

export function emptyToUndefined(value: unknown): unknown {
  return value === '' || value === null ? undefined : value;
}

/** Reusable email + optional phone pair for any form that collects contact details. */
export const contactDetailsSchema = z.object({
  email: emailSchema,
  phone: optionalField(phoneSchema),
});
export type ContactDetails = z.infer<typeof contactDetailsSchema>;

/** Flattens a ZodError into `{ field: firstMessage }` for form libraries and inline errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    out[key] ??= issue.message;
  }
  return out;
}
