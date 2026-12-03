import { describe, expect, it } from 'vitest';
import { isStaff } from './staff';

const user = (roles: string[], permissions: string[] = ['user:read']) => ({ roles, permissions });

describe('isStaff', () => {
  it('accepts accounts with a staff role and permissions', () => {
    expect(isStaff(user(['ADMIN'], ['user:read', 'business:verify']))).toBe(true);
    expect(isStaff(user(['SUPPORT']))).toBe(true);
  });

  it('rejects customers, role-less accounts and staff roles without permissions', () => {
    expect(isStaff(user(['BUYER'], []))).toBe(false);
    expect(isStaff(user(['SUPPLIER']))).toBe(false);
    expect(isStaff(user([], []))).toBe(false);
    expect(isStaff(user(['ADMIN'], []))).toBe(false);
  });

  it('rejects mixed accounts (a customer role is never staff)', () => {
    expect(isStaff(user(['ADMIN', 'BUYER']))).toBe(false);
  });
});
