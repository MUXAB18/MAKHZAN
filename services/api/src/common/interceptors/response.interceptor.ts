import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { ApiSuccessResponse, PaginationMeta } from '@makhzan/shared';
import { map, type Observable } from 'rxjs';

/**
 * Controllers/services may return a `Paginated` value to supply pagination metadata;
 * anything else is wrapped as plain `data`.
 */
export class Paginated<T> {
  constructor(
    public readonly items: T[],
    public readonly meta: PaginationMeta,
  ) {}
}

/** Wraps every successful response in the standard `{ success, data, meta? }` envelope. */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiSuccessResponse<unknown>> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<unknown>> {
    return next
      .handle()
      .pipe(
        map((value) =>
          value instanceof Paginated
            ? { success: true as const, data: value.items, meta: value.meta }
            : { success: true as const, data: value },
        ),
      );
  }
}
