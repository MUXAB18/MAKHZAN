import { describe, expect, it } from 'vitest';
import { resolveDestination, type BusinessSummary } from './index';

const biz = (
  id: string,
  businessType: BusinessSummary['businessType'] = 'BUYER',
  myMembershipStatus: BusinessSummary['myMembershipStatus'] = 'ACTIVE',
): BusinessSummary => ({
  id,
  legalName: id,
  displayName: null,
  businessType,
  country: 'AE',
  city: null,
  verificationStatus: 'NOT_SUBMITTED',
  myRole: 'OWNER',
  myMembershipStatus,
  createdAt: '2026-01-01T00:00:00.000Z',
});

describe('resolveDestination', () => {
  it('sends users without an active business to onboarding, carrying pending invitations', () => {
    expect(resolveDestination([])).toEqual({ kind: 'onboarding', invitations: [] });
    const invited = biz('i', 'SUPPLIER', 'INVITED');
    expect(resolveDestination([invited, biz('s', 'BUYER', 'SUSPENDED')])).toEqual({
      kind: 'onboarding',
      invitations: [invited],
    });
  });

  it('opens the single business in its area', () => {
    expect(resolveDestination([biz('a', 'BUYER')])).toMatchObject({ kind: 'home', area: 'buyer' });
    expect(resolveDestination([biz('a', 'SUPPLIER')])).toMatchObject({
      kind: 'home',
      area: 'supplier',
    });
  });

  it('uses the stated preference only for BOTH businesses', () => {
    expect(resolveDestination([biz('a', 'BOTH')], { preferredType: 'SUPPLIER' })).toMatchObject({
      area: 'supplier',
    });
    expect(resolveDestination([biz('a', 'BOTH')])).toMatchObject({ area: 'buyer' });
    expect(resolveDestination([biz('a', 'BUYER')], { preferredType: 'SUPPLIER' })).toMatchObject({
      area: 'buyer',
    });
  });

  it('asks to choose among several, honouring a still-valid selection only', () => {
    const list = [biz('a', 'BUYER'), biz('b', 'SUPPLIER')];
    expect(resolveDestination(list)).toMatchObject({ kind: 'select-business' });
    expect(resolveDestination(list, { selectedBusinessId: 'b' })).toMatchObject({
      kind: 'home',
      area: 'supplier',
    });
    // A stale/foreign id (not an active membership) is ignored, never trusted.
    expect(resolveDestination(list, { selectedBusinessId: 'zzz' })).toMatchObject({
      kind: 'select-business',
    });
    expect(
      resolveDestination([biz('a'), biz('b', 'BUYER', 'SUSPENDED')], { selectedBusinessId: 'b' }),
    ).toMatchObject({
      kind: 'home',
      business: { id: 'a' },
    });
  });
});
