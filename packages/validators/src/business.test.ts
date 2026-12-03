import { describe, expect, it } from 'vitest';
import {
  createBusinessSchema,
  createBuyerProfileSchema,
  inviteMemberSchema,
  registerDocumentSchema,
  reviewReasonSchema,
  updateBusinessSchema,
  updateMemberSchema,
  updateSupplierProfileSchema,
} from './index';

const business = { legalName: ' Gulf Foods LLC ', businessType: 'BUYER', country: 'ae' };

describe('business schemas', () => {
  it('normalises a valid business and treats empty optional fields as absent', () => {
    const parsed = createBusinessSchema.parse({ ...business, city: '', website: '', phone: '' });
    expect(parsed).toMatchObject({ legalName: 'Gulf Foods LLC', country: 'AE' });
    expect(parsed.city).toBeUndefined();
    expect(parsed.website).toBeUndefined();
  });

  it('rejects bad types, countries, urls and phones; strips unknown keys', () => {
    for (const bad of [
      { ...business, businessType: 'ADMIN' },
      { ...business, country: 'UAE' },
      { ...business, website: 'ftp://x.test' },
      { ...business, website: 'javascript:alert(1)' },
      { ...business, phone: '12345' },
      { legalName: '', businessType: 'BUYER', country: 'AE' },
    ]) {
      expect(createBusinessSchema.safeParse(bad).success).toBe(false);
    }
    const parsed = createBusinessSchema.parse({ ...business, status: 'VERIFIED', id: 'x' });
    expect(parsed).not.toHaveProperty('status');
    expect(parsed).not.toHaveProperty('id');
  });

  it('updates: null/empty clears, absent keeps, at least one field required, no type/status', () => {
    expect(updateBusinessSchema.parse({ website: null })).toEqual({ website: null });
    expect(updateBusinessSchema.parse({ city: '' })).toEqual({ city: null });
    expect(updateBusinessSchema.safeParse({}).success).toBe(false);
    expect(updateBusinessSchema.safeParse({ businessType: 'SUPPLIER' }).success).toBe(false); // nothing left after stripping
  });

  it('validates members', () => {
    expect(inviteMemberSchema.parse({ email: 'A@B.CO' })).toEqual({
      email: 'a@b.co',
      role: 'MEMBER',
    });
    expect(inviteMemberSchema.safeParse({ email: 'a@b.co', role: 'SUPERUSER' }).success).toBe(
      false,
    );
    expect(updateMemberSchema.safeParse({}).success).toBe(false);
    expect(updateMemberSchema.safeParse({ membershipStatus: 'INVITED' }).success).toBe(false);
  });

  it('validates profiles: de-duplicates lists, bounds numbers, decimals as strings', () => {
    const id = '0197d0b8-1111-7000-8000-000000000001';
    const buyer = createBuyerProfileSchema.parse({
      businessId: id,
      preferredCommodities: ['Rice', 'Rice', ' Wheat '],
      destinationCountries: ['ae', 'AE', 'sa'],
      monthlyPurchaseVolume: '10.5',
    });
    expect(buyer.preferredCommodities).toEqual(['Rice', 'Wheat']);
    expect(buyer.destinationCountries).toEqual(['AE', 'SA']);
    expect(
      createBuyerProfileSchema.safeParse({ businessId: id, monthlyPurchaseVolume: 10 }).success,
    ).toBe(false);
    expect(updateSupplierProfileSchema.safeParse({ exportExperienceYears: 101 }).success).toBe(
      false,
    );
    expect(updateSupplierProfileSchema.safeParse({ exportExperienceYears: null }).success).toBe(
      true,
    );
  });

  it('validates document metadata and review reasons', () => {
    const ok = {
      documentType: 'TAX_CERTIFICATE',
      fileName: 'tax.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 100,
    };
    expect(registerDocumentSchema.safeParse(ok).success).toBe(true);
    for (const bad of [
      { ...ok, fileName: '../x.pdf' },
      { ...ok, fileName: 'a/b.pdf' },
      { ...ok, mimeType: 'text/html' },
      { ...ok, sizeBytes: 11 * 1024 * 1024 },
    ]) {
      expect(registerDocumentSchema.safeParse(bad).success).toBe(false);
    }
    expect(reviewReasonSchema.safeParse({ reason: 'ok' }).success).toBe(false);
    expect(reviewReasonSchema.safeParse({ reason: 'Not legible' }).success).toBe(true);
  });
});
