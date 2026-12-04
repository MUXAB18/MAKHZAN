import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import {
  resolveDestination,
  type CreateProductRequest,
  type CreateQuotationRequest,
  type Id,
  type OrderStatus,
  type ProductCategory,
  type QuotationStatus,
  type RespondQuotationRequest,
  type UpdateOrderStatusRequest,
  type UpdateProductRequest,
} from '@makhzan/shared';
import { getAppConfig } from '../../config/app-config';
import { api } from '../../lib/api';
import { useSessionStore } from '../../stores/session-store';
import { useMemberships } from '../auth/use-memberships';

/** How often lists re-check the server, so what the other app does shows up without a manual refresh. */
const LIVE_MS = 15_000;
const PAGE = 50;

/** The business this app session is acting as (selected, or the only one). */
export function useActiveBusinessId(): Id | undefined {
  const memberships = useMemberships();
  const selected = useSessionStore((s) => s.selectedBusinessId);
  if (!memberships.data) return selected ?? undefined;
  const d = resolveDestination(memberships.data, {
    selectedBusinessId: selected,
    preferredType: getAppConfig().role,
  });
  return d.kind === 'home' ? d.business.id : (selected ?? undefined);
}

const root = {
  products: ['products'],
  quotations: ['quotations'],
  orders: ['orders'],
  chat: ['conversations'],
  notifications: ['notifications'],
} as const;

/** Anything a trade action can change: refresh every trade list at once. */
function refreshTrade(qc: QueryClient) {
  for (const key of [root.quotations, root.orders, root.products, root.notifications]) {
    void qc.invalidateQueries({ queryKey: key });
  }
}

// ───────────────────────────── Products ─────────────────────────────

export interface ProductFilters {
  search?: string;
  category?: ProductCategory;
  maxPrice?: string;
  maxMoq?: string;
  sortBy?: 'createdAt' | 'priceFrom' | 'name';
  sortOrder?: 'asc' | 'desc';
}

/** Marketplace search (buyers): only live products of verified suppliers. */
export function useMarketplaceProducts(filters: ProductFilters = {}) {
  return useQuery({
    queryKey: [...root.products, 'market', filters],
    queryFn: ({ signal }) => api.products.list({ ...filters, pageSize: PAGE }, { signal }),
    placeholderData: keepPreviousData,
    select: (p) => p.items,
    refetchInterval: LIVE_MS * 2,
  });
}

/** A supplier's own catalogue, live or hidden. */
export function useMyProducts() {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.products, 'mine', businessId],
    enabled: !!businessId,
    queryFn: ({ signal }) => api.products.list({ mine: true, businessId, pageSize: PAGE }, { signal }),
    select: (p) => p.items,
    refetchInterval: LIVE_MS,
  });
}

export function useProduct(id: Id | undefined) {
  return useQuery({
    queryKey: [...root.products, id],
    enabled: !!id,
    queryFn: ({ signal }) => api.products.get(id!, { signal }),
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: (input: Omit<CreateProductRequest, 'businessId'>) =>
      api.products.create({ ...input, businessId }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: root.products }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: Id } & Omit<UpdateProductRequest, 'businessId'>) =>
      api.products.update(id, { ...input, businessId }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: root.products }),
  });
}

// ───────────────────────────── Quotations ─────────────────────────────

export function useQuotations(status?: QuotationStatus) {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.quotations, 'list', businessId, status],
    enabled: !!businessId,
    queryFn: ({ signal }) =>
      api.quotations.list({ businessId, status, pageSize: PAGE }, { signal }),
    select: (p) => p.items,
    refetchInterval: LIVE_MS,
  });
}

export function useQuotation(id: Id | undefined) {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.quotations, 'one', id, businessId],
    enabled: !!id && !!businessId,
    queryFn: ({ signal }) => api.quotations.get(id!, { businessId }, { signal }),
    refetchInterval: LIVE_MS,
  });
}

export function useRequestQuotation() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: (input: Omit<CreateQuotationRequest, 'businessId'>) =>
      api.quotations.request({ ...input, businessId }),
    onSuccess: () => refreshTrade(qc),
  });
}

export function useRespondQuotation() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: Id } & Omit<RespondQuotationRequest, 'businessId'>) =>
      api.quotations.respond(id, { ...input, businessId }),
    onSuccess: () => refreshTrade(qc),
  });
}

/** Buyer accepts, or either side declines, or the buyer cancels. */
export function useQuotationAction(action: 'accept' | 'decline' | 'cancel') {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: (id: Id) => api.quotations[action](id, { businessId }),
    onSuccess: () => refreshTrade(qc),
  });
}

// ───────────────────────────── Orders ─────────────────────────────

export function useOrders(status?: OrderStatus) {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.orders, 'list', businessId, status],
    enabled: !!businessId,
    queryFn: ({ signal }) => api.orders.list({ businessId, status, pageSize: PAGE }, { signal }),
    select: (p) => p.items,
    refetchInterval: LIVE_MS,
  });
}

export function useOrder(id: Id | undefined) {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.orders, 'one', id, businessId],
    enabled: !!id && !!businessId,
    queryFn: ({ signal }) => api.orders.get(id!, { businessId }, { signal }),
    refetchInterval: LIVE_MS,
  });
}

export function useUpdateOrderStatus() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: Id } & Omit<UpdateOrderStatusRequest, 'businessId'>) =>
      api.orders.updateStatus(id, { ...input, businessId }),
    onSuccess: () => refreshTrade(qc),
  });
}

// ───────────────────────────── Chat ─────────────────────────────

export function useConversations() {
  const businessId = useActiveBusinessId();
  return useQuery({
    queryKey: [...root.chat, 'list', businessId],
    enabled: !!businessId,
    queryFn: ({ signal }) => api.conversations.list({ businessId, pageSize: PAGE }, { signal }),
    select: (p) => p.items,
    refetchInterval: 8_000,
  });
}

/** Oldest first, ready to render. */
export function useMessages(conversationId: Id | undefined) {
  const businessId = useActiveBusinessId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: [...root.chat, 'messages', conversationId, businessId],
    enabled: !!conversationId && !!businessId,
    queryFn: async ({ signal }) => {
      const page = await api.conversations.messages(
        conversationId!,
        { businessId, pageSize: 100 },
        { signal },
      );
      // Opening the thread marks the other side's messages as read.
      void api.conversations
        .markRead(conversationId!, { businessId })
        .then(() => qc.invalidateQueries({ queryKey: [...root.chat, 'list'] }))
        .catch(() => undefined);
      return [...page.items].reverse();
    },
    refetchInterval: 5_000,
  });
}

export function useSendMessage(conversationId: Id | undefined) {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: (body: string) => api.conversations.send(conversationId!, { businessId, body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: root.chat }),
  });
}

/** Opens (or reuses) the thread with another business, e.g. "Message supplier". */
export function useStartConversation() {
  const qc = useQueryClient();
  const businessId = useActiveBusinessId();
  return useMutation({
    mutationFn: (counterpartBusinessId: Id) =>
      api.conversations.start({ businessId, counterpartBusinessId }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: root.chat }),
  });
}

// ───────────────────────────── Notifications ─────────────────────────────

export function useNotifications() {
  return useQuery({
    queryKey: [...root.notifications, 'list'],
    queryFn: ({ signal }) => api.notifications.list({ pageSize: 50 }, { signal }),
    select: (p) => p.items,
    refetchInterval: LIVE_MS,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: [...root.notifications, 'unread'],
    queryFn: ({ signal }) => api.notifications.unreadCount({ signal }),
    select: (c) => c.count,
    refetchInterval: LIVE_MS,
  });
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.notifications.markAllRead(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: root.notifications }),
  });
}

// ───────────────────────────── Formatting ─────────────────────────────

/** `"1150.00"` -> `$1,150`. */
export const usd = (v: string | number) =>
  `$${Math.round(Number(v)).toLocaleString('en-US')}`;

/** `2026-01-14` -> `14 Jan`. */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** `2h ago`, `Yesterday`, `3 Dec`. */
export function timeAgo(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  if (mins < 2880) return 'Yesterday';
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Two-letter initials for avatars. */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Maps a product category to the illustrated tile used until suppliers upload photos. */
export const kindOfCategory = (c: ProductCategory) =>
  ({ RICE: 'rice', FRUIT: 'mango', SPICES: 'chilli', CITRUS: 'citrus', OTHER: 'rice' })[c] as
    | 'rice'
    | 'mango'
    | 'chilli'
    | 'citrus';
