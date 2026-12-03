import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@makhzan/shared';
import { z } from 'zod';

/**
 * Standard list-query parameters. Feature modules build on `listQuerySchema` with their own
 * allow-list of sortable fields.
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/**
 * Pagination + free-text search + sorting restricted to an allow-list, so client strings never
 * reach the ORM as column names.
 *
 * `listQuerySchema(['createdAt', 'legalName'] as const, 'createdAt')`
 */
export function listQuerySchema<const F extends readonly [string, ...string[]]>(
  sortFields: F,
  defaultSortBy: F[number],
) {
  return paginationQuerySchema.extend({
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z.enum(sortFields).default(defaultSortBy),
  });
}
