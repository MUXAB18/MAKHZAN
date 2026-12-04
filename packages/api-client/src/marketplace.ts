import type {
  ConversationView,
  CreateProductRequest,
  CreateQuotationRequest,
  Id,
  MessageView,
  NotificationView,
  OrderView,
  Page,
  ProductCategory,
  ProductView,
  QuotationStatus,
  QuotationView,
  OrderStatus,
  RespondQuotationRequest,
  SendMessageRequest,
  StartConversationRequest,
  TradeSide,
  UnreadCount,
  UpdateOrderStatusRequest,
  UpdateProductRequest,
  MessageResult,
} from '@makhzan/shared';
import type { ApiClient } from './client';
import type { RequestOptions } from './types';

interface Paging {
  page?: number;
  pageSize?: number;
}
/** Which of the caller's businesses (and side) a request is for; both are optional when unambiguous. */
interface Acting {
  businessId?: Id;
  side?: TradeSide;
}

const q = (options: RequestOptions | undefined, params: object): RequestOptions => ({
  ...options,
  query: { ...(params as Record<string, string | number | boolean>), ...options?.query },
});

export class ProductsApi {
  constructor(private readonly client: ApiClient) {}
  list(
    params: Paging & {
      search?: string;
      category?: ProductCategory;
      maxMoq?: string;
      maxPrice?: string;
      sortBy?: 'createdAt' | 'priceFrom' | 'name';
      sortOrder?: 'asc' | 'desc';
      /** Supplier: list my own listings, active or not. */
      mine?: boolean;
      businessId?: Id;
    } = {},
    options?: RequestOptions,
  ): Promise<Page<ProductView>> {
    return this.client.getPage('/products', q(options, params));
  }
  get(id: Id, options?: RequestOptions) {
    return this.client.get<ProductView>(`/products/${id}`, options);
  }
  create(input: CreateProductRequest, options?: RequestOptions) {
    return this.client.post<ProductView>('/products', input, options);
  }
  update(id: Id, input: UpdateProductRequest, options?: RequestOptions) {
    return this.client.patch<ProductView>(`/products/${id}`, input, options);
  }
  remove(id: Id, options?: RequestOptions) {
    return this.client.delete<MessageResult>(`/products/${id}`, options);
  }
}

export class QuotationsApi {
  constructor(private readonly client: ApiClient) {}
  list(
    params: Paging & Acting & { status?: QuotationStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<QuotationView>> {
    return this.client.getPage('/quotations', q(options, params));
  }
  get(id: Id, params: Acting = {}, options?: RequestOptions) {
    return this.client.get<QuotationView>(`/quotations/${id}`, q(options, params));
  }
  request(input: CreateQuotationRequest, options?: RequestOptions) {
    return this.client.post<QuotationView>('/quotations', input, options);
  }
  respond(id: Id, input: RespondQuotationRequest, options?: RequestOptions) {
    return this.client.post<QuotationView>(`/quotations/${id}/respond`, input, options);
  }
  accept(id: Id, params: Acting = {}, options?: RequestOptions) {
    return this.client.post<QuotationView>(
      `/quotations/${id}/accept`,
      undefined,
      q(options, params),
    );
  }
  decline(id: Id, params: Acting = {}, options?: RequestOptions) {
    return this.client.post<QuotationView>(
      `/quotations/${id}/decline`,
      undefined,
      q(options, params),
    );
  }
  cancel(id: Id, params: Acting = {}, options?: RequestOptions) {
    return this.client.post<QuotationView>(
      `/quotations/${id}/cancel`,
      undefined,
      q(options, params),
    );
  }
}

export class OrdersApi {
  constructor(private readonly client: ApiClient) {}
  list(
    params: Paging & Acting & { status?: OrderStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<OrderView>> {
    return this.client.getPage('/orders', q(options, params));
  }
  get(id: Id, params: Acting = {}, options?: RequestOptions) {
    return this.client.get<OrderView>(`/orders/${id}`, q(options, params));
  }
  updateStatus(id: Id, input: UpdateOrderStatusRequest, options?: RequestOptions) {
    return this.client.patch<OrderView>(`/orders/${id}/status`, input, options);
  }
}

export class ConversationsApi {
  constructor(private readonly client: ApiClient) {}
  list(
    params: Paging & { businessId?: Id } = {},
    options?: RequestOptions,
  ): Promise<Page<ConversationView>> {
    return this.client.getPage('/conversations', q(options, params));
  }
  start(input: StartConversationRequest, options?: RequestOptions) {
    return this.client.post<ConversationView>('/conversations', input, options);
  }
  /** Newest first: page 1 is the latest. Reverse for display. */
  messages(
    id: Id,
    params: Paging & { businessId?: Id } = {},
    options?: RequestOptions,
  ): Promise<Page<MessageView>> {
    return this.client.getPage(`/conversations/${id}/messages`, q(options, params));
  }
  send(id: Id, input: SendMessageRequest, options?: RequestOptions) {
    return this.client.post<MessageView>(`/conversations/${id}/messages`, input, options);
  }
  markRead(id: Id, params: { businessId?: Id } = {}, options?: RequestOptions) {
    return this.client.post<{ marked: number }>(
      `/conversations/${id}/read`,
      undefined,
      q(options, params),
    );
  }
}

export class NotificationsApi {
  constructor(private readonly client: ApiClient) {}
  list(
    params: Paging & { unreadOnly?: boolean } = {},
    options?: RequestOptions,
  ): Promise<Page<NotificationView>> {
    return this.client.getPage('/notifications', q(options, params));
  }
  unreadCount(options?: RequestOptions) {
    return this.client.get<UnreadCount>('/notifications/unread-count', options);
  }
  markRead(id: Id, options?: RequestOptions) {
    return this.client.post<NotificationView>(`/notifications/${id}/read`, undefined, options);
  }
  markAllRead(options?: RequestOptions) {
    return this.client.post<UnreadCount>('/notifications/read-all', undefined, options);
  }
}
