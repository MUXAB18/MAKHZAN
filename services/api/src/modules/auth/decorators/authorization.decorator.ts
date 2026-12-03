import { SetMetadata } from '@nestjs/common';

export const REQUIRED_PERMISSIONS_KEY = 'auth:permissions';
export const REQUIRED_ROLES_KEY = 'auth:roles';

/** The caller must hold ALL listed permissions, e.g. `@RequirePermissions('business:verify')`. */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/** The caller must hold AT LEAST ONE of the listed roles. Prefer permissions for new code. */
export const RequireRoles = (...roles: string[]) => SetMetadata(REQUIRED_ROLES_KEY, roles);
