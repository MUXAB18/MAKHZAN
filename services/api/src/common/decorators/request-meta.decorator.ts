import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { RequestMeta } from '../../modules/auth/request-meta.js';

/** Client IP and user agent of the request, for audit entries. */
export const Meta = createParamDecorator(
  (_data: unknown, context: ExecutionContext): RequestMeta => {
    const request = context.switchToHttp().getRequest<Request>();
    return { ipAddress: request.ip ?? null, userAgent: request.headers['user-agent'] ?? null };
  },
);
