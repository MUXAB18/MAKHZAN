import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiErrorCode } from '@makhzan/shared';
import type { Request } from 'express';
import { ApiException } from '../../../common/errors/api-exception.js';
import { PrismaService } from '../../../database/prisma.service.js';
import { assertCanAuthenticate } from '../account-status.js';
import { authUserInclude, toAuthUser, type AuthenticatedUser } from '../auth-user.js';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { SessionsService } from '../sessions.service.js';
import { TokenService } from '../token.service.js';

/**
 * Global guard (secure by default): every route needs a valid access token unless marked @Public().
 * Beyond the JWT signature it checks that the session is still live and re-reads the user, so
 * logout, password reset, suspension and role changes take effect immediately.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly sessions: SessionsService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      throw new ApiException(401, ApiErrorCode.UNAUTHORIZED, 'Authentication required');
    }

    const { userId, sessionId } = await this.tokens.verifyAccessToken(token);
    if (!(await this.sessions.isActive(sessionId))) {
      throw new ApiException(401, ApiErrorCode.ACCESS_TOKEN_INVALID, 'Session is no longer active');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: authUserInclude,
    });
    if (!user || user.deletedAt) {
      throw new ApiException(401, ApiErrorCode.ACCESS_TOKEN_INVALID, 'Invalid access token');
    }
    assertCanAuthenticate(user.status);

    request.user = { ...toAuthUser(user), sessionId };
    return true;
  }
}
