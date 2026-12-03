import type { PaginationMeta } from './api';

export interface PageParams {
  page: number;
  pageSize: number;
}

/** A page of items together with its metadata. */
export interface Page<T> {
  items: T[];
  meta: PaginationMeta;
}

/** Number of rows to skip for a 1-based page. */
export function offsetFor({ page, pageSize }: PageParams): number {
  return (page - 1) * pageSize;
}

/** Builds the metadata for a list response. `totalPages` is at least 1 so empty lists still have a page. */
export function buildPaginationMeta(
  totalItems: number,
  { page, pageSize }: PageParams,
): PaginationMeta {
  return { page, pageSize, totalItems, totalPages: Math.max(1, Math.ceil(totalItems / pageSize)) };
}
