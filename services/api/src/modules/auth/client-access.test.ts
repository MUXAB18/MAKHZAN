import { describe, expect, it } from 'vitest';
import { assertClientAllowed } from './client-access.js';

describe('assertClientAllowed', () => {
  it('lets customers and role-less accounts use WEB and MOBILE only', () => {
    for (const roles of [[], ['BUYER'], ['SUPPLIER'], ['BUYER', 'SUPPLIER']]) {
      expect(() => assertClientAllowed(roles, 'WEB')).not.toThrow();
      expect(() => assertClientAllowed(roles, 'MOBILE')).not.toThrow();
      expect(() => assertClientAllowed(roles, 'ADMIN')).toThrow();
    }
  });

  it('lets staff use ADMIN only', () => {
    for (const roles of [['ADMIN'], ['SUPPORT'], ['WAREHOUSE_MANAGER'], ['BUYER', 'ADMIN']]) {
      expect(() => assertClientAllowed(roles, 'ADMIN')).not.toThrow();
      expect(() => assertClientAllowed(roles, 'WEB')).toThrow();
      expect(() => assertClientAllowed(roles, 'MOBILE')).toThrow();
    }
  });
});
