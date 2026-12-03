import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { Prisma } from '@makhzan/database';
import type { ApiErrorResponse } from '@makhzan/shared';
import type { Request, Response } from 'express';

const STATUS_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  422: 'UNPROCESSABLE_ENTITY',
  429: 'TOO_MANY_REQUESTS',
};

/** Domain/validation code may be attached by throwing HttpException with `{ code, message, details }`. */
interface ErrorPayload {
  code?: string;
  message?: string | string[];
  details?: unknown;
}

/** Single place where every error becomes the standard `{ success: false, error }` envelope. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const { status, error } = this.normalize(exception);

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const body: ApiErrorResponse = {
      success: false,
      error,
      path: request.originalUrl,
      timestamp: new Date().toISOString(),
    };
    response.status(status).json(body);
  }

  private normalize(exception: unknown): { status: number; error: ApiErrorResponse['error'] } {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const res = exception.getResponse();
      const payload: ErrorPayload =
        typeof res === 'string' ? { message: res } : (res as ErrorPayload);
      const message = Array.isArray(payload.message)
        ? payload.message.join('; ')
        : (payload.message ?? exception.message);
      return {
        status,
        error: {
          code: payload.code ?? STATUS_CODES[status] ?? 'HTTP_ERROR',
          message,
          ...(payload.details !== undefined && { details: payload.details }),
        },
      };
    }

    const database = this.normalizePrismaError(exception);
    if (database) return database;

    // Unknown errors: never leak internals to clients.
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    };
  }

  /** Translates well-known database failures into safe, stable API errors. */
  private normalizePrismaError(
    exception: unknown,
  ): { status: number; error: ApiErrorResponse['error'] } | null {
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        case 'P2002':
          return {
            status: HttpStatus.CONFLICT,
            error: { code: 'ALREADY_EXISTS', message: 'A record with these values already exists' },
          };
        case 'P2003':
          return {
            status: HttpStatus.CONFLICT,
            error: {
              code: 'RELATED_RECORDS_CONFLICT',
              message: 'The operation conflicts with related records',
            },
          };
        case 'P2025':
          return {
            status: HttpStatus.NOT_FOUND,
            error: { code: 'NOT_FOUND', message: 'Record not found' },
          };
        default:
          return null;
      }
    }
    if (exception instanceof Prisma.PrismaClientInitializationError) {
      return {
        status: HttpStatus.SERVICE_UNAVAILABLE,
        error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is temporarily unavailable' },
      };
    }
    return null;
  }
}
