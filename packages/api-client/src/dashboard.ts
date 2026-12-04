import type {
  AdminAuditRow,
  AdminBusinessRow,
  AdminDocumentRow,
  AdminMarketplaceOverview,
  AdminOverview,
  AdminUserDetail,
  AdminUserRow,
  AnnouncementAudience,
  AnnouncementResult,
  BusinessStatus,
  DocumentStatus,
  Id,
  MyDashboard,
  OrderStatus,
  OrderView,
  Page,
  ProductCategory,
  ProductView,
  QuotationStatus,
  QuotationView,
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
  query: { ...(params as Record<string, string | number | boolean>), ...options?.query },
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

  // Operations (each needs its own permission; see docs/API.md)
  user(id: Id, options?: RequestOptions) {
    return this.client.get<AdminUserDetail>(`/admin/users/${id}`, options);
  }
  setUserStatus(
    id: Id,
    input: { status: 'ACTIVE' | 'SUSPENDED' | 'DISABLED'; reason?: string },
    options?: RequestOptions,
  ) {
    return this.client.post<AdminUserDetail>(`/admin/users/${id}/status`, input, options);
  }
  setUserRole(
    id: Id,
    input: { role: string; action: 'grant' | 'revoke' },
    options?: RequestOptions,
  ) {
    return this.client.post<AdminUserDetail>(`/admin/users/${id}/roles`, input, options);
  }
  marketplaceOverview(options?: RequestOptions) {
    return this.client.get<AdminMarketplaceOverview>('/admin/marketplace/overview', options);
  }
  products(
    params: ListParams & { category?: ProductCategory; isActive?: boolean } = {},
    options?: RequestOptions,
  ): Promise<Page<ProductView>> {
    return this.client.getPage('/admin/products', withQuery(options, params));
  }
  setProductStatus(
    id: Id,
    input: { isActive: boolean; reason?: string },
    options?: RequestOptions,
  ) {
    return this.client.post<ProductView>(`/admin/products/${id}/status`, input, options);
  }
  quotations(
    params: ListParams & { status?: QuotationStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<QuotationView>> {
    return this.client.getPage('/admin/quotations', withQuery(options, params));
  }
  orders(
    params: ListParams & { status?: OrderStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<OrderView>> {
    return this.client.getPage('/admin/orders', withQuery(options, params));
  }
  order(id: Id, options?: RequestOptions) {
    return this.client.get<OrderView>(`/admin/orders/${id}`, options);
  }
  cancelOrder(id: Id, input: { reason: string }, options?: RequestOptions) {
    return this.client.post<OrderView>(`/admin/orders/${id}/cancel`, input, options);
  }
  announce(
    input: { title: string; body: string; audience: AnnouncementAudience; href?: string },
    options?: RequestOptions,
  ) {
    return this.client.post<AnnouncementResult>('/admin/announcements', input, options);
  }
}

/** Endpoints scoped to the signed-in customer (`/me/*`). */
export class MeApi {
  constructor(private readonly client: ApiClient) {}

  dashboard(options?: RequestOptions) {
    return this.client.get<MyDashboard>('/me/dashboard', options);
  }
}
