import { ApiErrorCode, CUSTOMER_ROLES, ClientType } from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';

/**
 * Which application may an account sign in from?
 *  - staff (any role other than BUYER/SUPPLIER) -> ADMIN only
 *  - everyone else (customers, and newly registered accounts that have no role yet) -> MOBILE or WEB
 * A new account has no role until it creates (or accepts an invitation to) a business, which grants
 * the matching BUYER/SUPPLIER role server-side. Staff roles are only ever granted by an administrator.
 * The client type is fixed for a session family and re-checked on every refresh.
 */
export function assertClientAllowed(roles: readonly string[], client: ClientType): void {
  const customer = CUSTOMER_ROLES as readonly string[];
  const isStaff = roles.some((r) => !customer.includes(r));

  const allowed = client === ClientType.ADMIN ? isStaff : !isStaff;
  if (allowed) return;

  throw new ApiException(
    403,
    ApiErrorCode.CLIENT_NOT_ALLOWED,
    'This account cannot sign in from this application',
  );
}
