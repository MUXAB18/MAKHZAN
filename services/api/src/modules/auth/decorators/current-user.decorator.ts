import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth-user.js';

/** The user authenticated by JwtAuthGuard (roles/permissions loaded from the database). */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>().user;
});
