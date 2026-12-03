/** Primitive aliases that document intent. Validation lives in @makhzan/validators. */

/** UUID (v7) string. */
export type Id = string;
/** ISO 3166-1 alpha-2, upper-case (e.g. `PK`, `AE`). */
export type CountryCode = string;
/** ISO 4217, upper-case (e.g. `USD`). */
export type CurrencyCode = string;
/**
 * Monetary/quantity values travel as decimal strings (e.g. `"1234567.89"`), never JS numbers,
 * to avoid floating-point loss.
 */
export type DecimalString = string;
/** ISO 8601 timestamp string as serialized in JSON. */
export type IsoDateString = string;

export interface Timestamps {
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface Identified {
  id: Id;
}
