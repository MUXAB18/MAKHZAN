import { describe, expect, it } from 'vitest';
import { buildPaginationMeta, offsetFor } from './pagination';

describe('pagination helpers', () => {
  it('computes offsets for 1-based pages', () => {
    expect(offsetFor({ page: 1, pageSize: 20 })).toBe(0);
    expect(offsetFor({ page: 3, pageSize: 25 })).toBe(50);
  });

  it('builds metadata and rounds pages up', () => {
    expect(buildPaginationMeta(41, { page: 2, pageSize: 20 })).toEqual({
      page: 2,
      pageSize: 20,
      totalItems: 41,
      totalPages: 3,
    });
  });

  it('reports one page for an empty list', () => {
    expect(buildPaginationMeta(0, { page: 1, pageSize: 20 }).totalPages).toBe(1);
  });
});
