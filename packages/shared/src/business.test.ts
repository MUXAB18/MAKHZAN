import { describe, expect, it } from 'vitest';
import { BusinessPermission, businessPermissionsFor, rolesForBusinessType } from './index';

describe('business permissions', () => {
  it('lets owners and admins manage and members only read', () => {
    for (const role of ['OWNER', 'ADMIN'] as const) {
      expect(businessPermissionsFor(role)).toEqual(
        expect.arrayContaining(Object.values(BusinessPermission)),
      );
    }
    expect(businessPermissionsFor('MEMBER')).toEqual(['business:read', 'member:read']);
  });

  it('returns copies so callers cannot mutate the table', () => {
    businessPermissionsFor('MEMBER').push('business:update');
    expect(businessPermissionsFor('MEMBER')).toHaveLength(2);
  });

  it('maps business types to platform roles', () => {
    expect(rolesForBusinessType('BUYER')).toEqual(['BUYER']);
    expect(rolesForBusinessType('SUPPLIER')).toEqual(['SUPPLIER']);
    expect(rolesForBusinessType('BOTH')).toEqual(['BUYER', 'SUPPLIER']);
  });
});
