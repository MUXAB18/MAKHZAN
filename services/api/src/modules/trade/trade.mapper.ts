import type { Business, Product } from '@makhzan/database';
import type { PartyRef, ProductRef, SupplierRef } from '@makhzan/shared';

export const businessName = (b: Pick<Business, 'legalName' | 'tradeName'>) =>
  b.tradeName ?? b.legalName;

export const toPartyRef = (
  b: Pick<Business, 'id' | 'legalName' | 'tradeName' | 'city' | 'country'>,
): PartyRef => ({ id: b.id, name: businessName(b), city: b.city, country: b.country });

export const toSupplierRef = (
  b: Pick<Business, 'id' | 'legalName' | 'tradeName' | 'city' | 'country' | 'status'>,
): SupplierRef => ({ ...toPartyRef(b), verified: b.status === 'VERIFIED' });

export const toProductRef = (p: Pick<Product, 'id' | 'name' | 'category'>): ProductRef => ({
  id: p.id,
  name: p.name,
  category: p.category,
});

/** `YYYY-MM-DD` of a Postgres DATE column (stored at UTC midnight). */
export const dateOnly = (d: Date): string => d.toISOString().slice(0, 10);

/** Parses `YYYY-MM-DD` to a UTC-midnight Date, or null when it is not a real calendar date. */
export function parseDateOnly(value: string): Date | null {
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) || dateOnly(d) !== value ? null : d;
}
