import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@makhzan/shared';
import { z } from 'zod';

/**
 * Standard list-query parameters. Feature modules extend this with their own
 * filters and an allow-list of sortable fields.
 */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
