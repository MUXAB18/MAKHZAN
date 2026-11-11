import { describe, expect, it } from 'vitest';
import { paginationQuerySchema } from './pagination';

describe('paginationQuerySchema', () => {
  it('applies defaults', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20, sortOrder: 'desc' });
  });

  it('coerces query-string values', () => {
    expect(paginationQuerySchema.parse({ page: '2', pageSize: '50', sortOrder: 'asc' })).toEqual({
      page: 2,
      pageSize: 50,
      sortOrder: 'asc',
    });
  });

  it('rejects out-of-range values', () => {
    expect(paginationQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(paginationQuerySchema.safeParse({ sortOrder: 'sideways' }).success).toBe(false);
  });
});
