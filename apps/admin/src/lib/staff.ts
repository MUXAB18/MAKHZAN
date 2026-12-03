import { CUSTOMER_ROLES, type AuthUser } from '@makhzan/shared';

/**
 * Staff = at least one role, none of them a customer role, and at least one granted permission.
 * Pure on purpose: the server pages call it with the user the API just returned, and tests cover it.
 */
export const isStaff = (user: Pick<AuthUser, 'roles' | 'permissions'>): boolean =>
  user.roles.length > 0 &&
  user.permissions.length > 0 &&
  !user.roles.some((r) => (CUSTOMER_ROLES as readonly string[]).includes(r));
