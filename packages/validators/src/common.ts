import { z } from 'zod';

/** UUID (any version), e.g. `/businesses/:id`. */
export const idSchema = z.uuid();
export const idParamSchema = z.object({ id: idSchema });

/** Trimmed, lower-cased email - matches the database CHECK that emails are stored lower-case. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

/** ISO 3166-1 alpha-2, normalized to upper-case. */
export const countryCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'Must be a 2-letter country code');

/** ISO 4217, normalized to upper-case. */
export const currencyCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, 'Must be a 3-letter currency code');

/** International phone number in E.164 format, e.g. `+923001234567`. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{6,14}$/, 'Use international format, e.g. +923001234567');

/**
 * Non-negative decimal carried as a string to avoid float loss (default matches Decimal(18,2)).
 * Never use `z.number()` for money.
 */
export function decimalStringSchema({
  precision = 18,
  scale = 2,
}: { precision?: number; scale?: number } = {}) {
  const integerDigits = precision - scale;
  const pattern = new RegExp(`^\\d{1,${integerDigits}}(\\.\\d{1,${scale}})?$`);
  return z
    .string()
    .trim()
    .regex(pattern, `Must be a non-negative decimal with up to ${scale} decimal places`);
}

export type Id = z.infer<typeof idSchema>;
