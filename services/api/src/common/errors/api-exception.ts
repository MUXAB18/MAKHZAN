import { HttpException } from '@nestjs/common';

/**
 * HttpException carrying a stable machine-readable `code`; AllExceptionsFilter renders it into
 * the standard error envelope.
 */
export class ApiException extends HttpException {
  constructor(status: number, code: string, message: string, details?: unknown) {
    super({ code, message, ...(details !== undefined && { details }) }, status);
  }
}
