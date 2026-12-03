import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { Paginated, ResponseInterceptor } from './response.interceptor.js';

const run = (value: unknown) =>
  firstValueFrom(
    new ResponseInterceptor().intercept(
      {} as ExecutionContext,
      { handle: () => of(value) } as CallHandler,
    ),
  );

describe('ResponseInterceptor', () => {
  it('wraps plain values as data', async () => {
    await expect(run({ a: 1 })).resolves.toEqual({ success: true, data: { a: 1 } });
  });

  it('wraps Paginated results with metadata from @makhzan/shared', async () => {
    await expect(run(Paginated.of(['x'], 41, { page: 2, pageSize: 20 }))).resolves.toEqual({
      success: true,
      data: ['x'],
      meta: { page: 2, pageSize: 20, totalItems: 41, totalPages: 3 },
    });
  });
});
