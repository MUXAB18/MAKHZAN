import { useMemo } from 'react';
import {
  initialsOf,
  kindOfCategory,
  shortDate,
  useMarketplaceProducts,
  useOrders as useLiveOrders,
  useProduct,
  useQuotations,
  type OrderView,
  type ProductCategory,
  type ProductKind,
  type ProductView,
  type QuotationView,
} from '@makhzan/mobile-core';
import { CURRENCIES, usePrefs } from '../state/prefs';

/**
 * Live marketplace data for the buyer app. The screens were designed around the shapes below,
 * so the API's views are adapted into them here instead of being threaded through every screen.
 */
export interface Product {
  id: string;
  /** The supplier's business id, used to start a conversation. */
  supplierId: string;
  name: string;
  kind: ProductKind;
  category: 'Rice' | 'Fruit' | 'Spices' | 'Citrus' | 'Other';
  supplier: string;
  initials: string;
  city: string;
  priceFrom: number;
  priceTo: number;
  moq: number;
  leadTime: string;
  origin: string;
  packaging: string;
  description: string;
  verified: boolean;
  tag?: string;
}

export const CATEGORIES = ['All', 'Rice', 'Fruit', 'Spices', 'Citrus'] as const;

const CATEGORY_LABEL: Record<ProductCategory, Product['category']> = {
  RICE: 'Rice',
  FRUIT: 'Fruit',
  SPICES: 'Spices',
  CITRUS: 'Citrus',
  OTHER: 'Other',
};

export const CATEGORY_API: Record<string, ProductCategory> = {
  Rice: 'RICE',
  Fruit: 'FRUIT',
  Spices: 'SPICES',
  Citrus: 'CITRUS',
};

export function toProduct(p: ProductView): Product {
  return {
    id: p.id,
    supplierId: p.supplier.id,
    name: p.name,
    kind: kindOfCategory(p.category),
    category: CATEGORY_LABEL[p.category],
    supplier: p.supplier.name,
    initials: initialsOf(p.supplier.name),
    city: p.supplier.city ?? p.supplier.country,
    priceFrom: Number(p.priceFrom),
    priceTo: Number(p.priceTo),
    moq: Number(p.moq),
    leadTime: `${p.leadTimeMinDays}–${p.leadTimeMaxDays} days`,
    origin: p.origin ?? '—',
    packaging: p.packaging ?? '—',
    description: p.description ?? '',
    verified: p.supplier.verified,
  };
}

/** Live products of verified suppliers. */
export function useProducts() {
  const q = useMarketplaceProducts();
  const data = useMemo(() => q.data?.map(toProduct) ?? [], [q.data]);
  return { ...q, data };
}

export function useProductById(id: string | undefined) {
  const q = useProduct(id);
  const data = useMemo(() => (q.data ? toProduct(q.data) : undefined), [q.data]);
  return { ...q, data };
}

/** Formats a USD amount in the buyer's chosen display currency. */
export const money = (n: number) => {
  const c = CURRENCIES[usePrefs.getState().currency];
  return `${c.prefix}${Math.round(n * c.rate).toLocaleString('en-US')}`;
};

// ───────────────────────────── Quotes ─────────────────────────────

export type QuoteStatus = 'ready' | 'waiting' | 'past';

export interface Quote {
  id: string;
  product: { id: string; name: string; kind: ProductKind; supplier: string; initials: string; supplierId: string };
  qty: number;
  terms: 'FOB' | 'CFR' | 'CIF';
  /** Total in USD; 0 until the supplier replies. */
  total: number;
  unitPrice: number;
  left: string;
  urgent: boolean;
  /** Share of the offer's validity already used (0..1). */
  used: number;
  status: QuoteStatus;
  /** Raw API status, for screens that need the precise state. */
  state: QuotationView['status'];
  note?: string;
  orderId: string | null;
  port: string;
  neededBy: string;
  validUntil: string | null;
  createdAt: string;
}

const DAY = 86_400_000;

export function toQuote(v: QuotationView): Quote {
  const ready = v.status === 'QUOTED';
  const waiting = v.status === 'REQUESTED';
  const validUntil = v.validUntil ? new Date(v.validUntil).getTime() : null;
  const respondedAt = v.respondedAt ? new Date(v.respondedAt).getTime() : null;
  const daysLeft = validUntil ? Math.max(0, Math.ceil((validUntil - Date.now()) / DAY)) : 0;
  let left: string;
  if (ready) left = daysLeft <= 0 ? 'Expires today' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`;
  else if (waiting) left = `Sent ${shortDate(v.createdAt)}`;
  else
    left =
      { ACCEPTED: 'Accepted', DECLINED: 'Declined', CANCELLED: 'Cancelled', EXPIRED: 'Expired' }[
        v.status as 'ACCEPTED' | 'DECLINED' | 'CANCELLED' | 'EXPIRED'
      ] ?? v.status;
  let used = 1;
  if (ready && validUntil && respondedAt && validUntil > respondedAt) {
    used = Math.min(1, Math.max(0, (Date.now() - respondedAt) / (validUntil - respondedAt)));
  } else if (waiting) used = 0;
  return {
    id: v.id,
    product: {
      id: v.product.id,
      name: v.product.name,
      kind: kindOfCategory(v.product.category),
      supplier: v.supplier.name,
      initials: initialsOf(v.supplier.name),
      supplierId: v.supplier.id,
    },
    qty: Number(v.quantity),
    terms: v.incoterm,
    total: v.totalPrice ? Number(v.totalPrice) : 0,
    unitPrice: v.unitPrice ? Number(v.unitPrice) : 0,
    left,
    urgent: ready && daysLeft <= 2,
    used,
    status: ready ? 'ready' : waiting ? 'waiting' : 'past',
    state: v.status,
    note: v.supplierNote ?? (waiting ? `${v.supplier.name} will reply here.` : undefined),
    orderId: v.orderId,
    port: v.destinationPort,
    neededBy: v.neededBy,
    validUntil: v.validUntil,
    createdAt: v.createdAt,
  };
}

export function useQuotes() {
  const q = useQuotations();
  const data = useMemo(() => q.data?.map(toQuote) ?? [], [q.data]);
  return { ...q, data };
}

// ───────────────────────────── Orders ─────────────────────────────

export type OrderLabel = 'Preparing' | 'In transit' | 'Delivered' | 'Cancelled';

export interface Order {
  /** API id, used in routes. */
  id: string;
  /** Display reference, e.g. MK-2041. */
  ref: string;
  product: Quote['product'];
  qty: number;
  total: number;
  status: OrderLabel;
  progress: number;
  eta: string;
  stage: number;
  terms: 'FOB' | 'CFR' | 'CIF';
  port: string;
  quotationId: string;
  createdAt: string;
  shippedAt: string | null;
  deliveredAt: string | null;
  etaDate: string;
}

const ORDER_LABEL: Record<OrderView['status'], { label: OrderLabel; progress: number; stage: number }> = {
  PREPARING: { label: 'Preparing', progress: 0.1, stage: 0 },
  IN_TRANSIT: { label: 'In transit', progress: 0.6, stage: 2 },
  DELIVERED: { label: 'Delivered', progress: 1, stage: 3 },
  CANCELLED: { label: 'Cancelled', progress: 0, stage: 0 },
};

export function toOrder(v: OrderView): Order {
  const s = ORDER_LABEL[v.status];
  return {
    id: v.id,
    ref: v.reference,
    product: {
      id: v.product.id,
      name: v.product.name,
      kind: kindOfCategory(v.product.category),
      supplier: v.supplier.name,
      initials: initialsOf(v.supplier.name),
      supplierId: v.supplier.id,
    },
    qty: Number(v.quantity),
    total: Number(v.totalPrice),
    status: s.label,
    progress: s.progress,
    eta: v.status === 'DELIVERED' ? 'Delivered' : v.status === 'CANCELLED' ? 'Cancelled' : shortDate(v.eta),
    stage: s.stage,
    terms: v.incoterm,
    port: v.destinationPort,
    quotationId: v.quotationId,
    createdAt: v.createdAt,
    shippedAt: v.shippedAt,
    deliveredAt: v.deliveredAt,
    etaDate: v.eta,
  };
}

export function useOrders() {
  const q = useLiveOrders();
  const data = useMemo(() => q.data?.map(toOrder) ?? [], [q.data]);
  return { ...q, data };
}
