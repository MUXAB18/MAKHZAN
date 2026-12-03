import { UserStatus } from '@makhzan/database';
import { ApiErrorCode } from '@makhzan/shared';
import { ApiException } from '../../common/errors/api-exception.js';

/** Single place that decides whether an account in a given status may hold a session. */
export function assertCanAuthenticate(status: UserStatus): void {
  switch (status) {
    case UserStatus.ACTIVE:
      return;
    case UserStatus.PENDING_VERIFICATION:
      throw new ApiException(
        403,
        ApiErrorCode.EMAIL_NOT_VERIFIED,
        'Verify your email address to sign in',
      );
    case UserStatus.SUSPENDED:
      throw new ApiException(
        403,
        ApiErrorCode.ACCOUNT_SUSPENDED,
        'This account has been suspended',
      );
    case UserStatus.DISABLED:
      throw new ApiException(403, ApiErrorCode.ACCOUNT_DISABLED, 'This account has been disabled');
  }
}
