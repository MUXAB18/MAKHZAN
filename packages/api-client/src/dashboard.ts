import type {
  AdminAuditRow,
  AdminBusinessRow,
  AdminDocumentRow,
  AdminOverview,
  AdminUserRow,
  BusinessStatus,
  DocumentStatus,
  MyDashboard,
  Page,
  UserStatus,
} from '@makhzan/shared';
import type { ApiClient } from './client';
import type { RequestOptions } from './types';

export interface ListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  sortOrder?: 'asc' | 'desc';
}

const withQuery = (options: RequestOptions | undefined, params: object): RequestOptions => ({
  ...options,
  query: { ...(params as Record<string, string | number>), ...options?.query },
});

/** Staff-only endpoints (`/admin/*`). The caller needs the matching `*:read` permissions. */
export class AdminApi {
  constructor(private readonly client: ApiClient) {}

  overview(options?: RequestOptions) {
    return this.client.get<AdminOverview>('/admin/overview', options);
  }
  users(
    params: ListParams & { status?: UserStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<AdminUserRow>> {
    return this.client.getPage('/admin/users', withQuery(options, params));
  }
  businesses(
    params: ListParams & { status?: BusinessStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<AdminBusinessRow>> {
    return this.client.getPage('/admin/businesses', withQuery(options, params));
  }
  documents(
    params: ListParams & { status?: DocumentStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<AdminDocumentRow>> {
    return this.client.getPage('/admin/documents', withQuery(options, params));
  }
  auditLogs(params: ListParams = {}, options?: RequestOptions): Promise<Page<AdminAuditRow>> {
    return this.client.getPage('/admin/audit-logs', withQuery(options, params));
  }
}

/** Endpoints scoped to the signed-in customer (`/me/*`). */
export class MeApi {
  constructor(private readonly client: ApiClient) {}

  dashboard(options?: RequestOptions) {
    return this.client.get<MyDashboard>('/me/dashboard', options);
  }
}
