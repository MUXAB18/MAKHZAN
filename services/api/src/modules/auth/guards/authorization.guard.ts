import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode } from '@makhzan/shared';
import type { Request } from 'express';
import { ApiException } from '../../../common/errors/api-exception.js';
import type { AuthenticatedUser } from '../auth-user.js';
import {
  REQUIRED_PERMISSIONS_KEY,
  REQUIRED_ROLES_KEY,
} from '../decorators/authorization.decorator.js';

/** Enforces @RequirePermissions / @RequireRoles using roles loaded server-side by JwtAuthGuard. */
@Injectable()
export class AuthorizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    const permissions = this.reflector.getAllAndOverride<string[] | undefined>(
      REQUIRED_PERMISSIONS_KEY,
      targets,
    );
    const roles = this.reflector.getAllAndOverride<string[] | undefined>(
      REQUIRED_ROLES_KEY,
      targets,
    );
    if (!permissions?.length && !roles?.length) return true;

    const user = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>().user;
    if (!user) throw new ApiException(401, ApiErrorCode.UNAUTHORIZED, 'Authentication required');

    const hasPermissions =
      !permissions?.length || permissions.every((p) => user.permissions.includes(p));
    const hasRole = !roles?.length || roles.some((r) => user.roles.includes(r));
    if (!hasPermissions || !hasRole) {
      throw new ApiException(
        403,
        ApiErrorCode.FORBIDDEN,
        'You do not have permission to perform this action',
      );
    }
    return true;
  }
}
