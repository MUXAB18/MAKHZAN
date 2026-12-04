import type { DecimalString, Id, IsoDateString } from './common';
import type {
  Incoterm,
  NotificationKind,
  OrderStatus,
  ProductCategory,
  QuotationStatus,
} from './enums';

/** Which side of a trade the caller is acting as. */
export type TradeSide = 'BUYER' | 'SUPPLIER';

export interface PartyRef {
  id: Id;
  name: string;
  city: string | null;
  country: string;
}

export interface SupplierRef extends PartyRef {
  /** True once an administrator has verified the business. */
  verified: boolean;
}

export interface ProductRef {
  id: Id;
  name: string;
  category: ProductCategory;
}

// ───────────────────────────── Products ─────────────────────────────

export interface ProductView {
  id: Id;
  name: string;
  category: ProductCategory;
  description: string | null;
  origin: string | null;
  packaging: string | null;
  /** Price range per metric tonne. */
  priceFrom: DecimalString;
  priceTo: DecimalString;
  currency: string;
  /** Minimum order, metric tonnes. */
  moq: DecimalString;
  leadTimeMinDays: number;
  leadTimeMaxDays: number;
  isActive: boolean;
  supplier: SupplierRef;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface CreateProductRequest {
  businessId?: Id;
  name: string;
  category: ProductCategory;
  description?: string;
  origin?: string;
  packaging?: string;
  priceFrom: DecimalString;
  priceTo: DecimalString;
  currency?: string;
  moq: DecimalString;
  leadTimeMinDays: number;
  leadTimeMaxDays: number;
}

export type UpdateProductRequest = Partial<Omit<CreateProductRequest, 'businessId'>> & {
  businessId?: Id;
  isActive?: boolean;
};

// ───────────────────────────── Quotations ─────────────────────────────

export interface QuotationView {
  id: Id;
  status: QuotationStatus;
  product: ProductRef;
  buyer: PartyRef;
  supplier: SupplierRef;
  quantity: DecimalString;
  incoterm: Incoterm;
  destinationPort: string;
  /** Calendar date, YYYY-MM-DD. */
  neededBy: string;
  wantsSample: boolean;
  notes: string | null;
  unitPrice: DecimalString | null;
  totalPrice: DecimalString | null;
  currency: string;
  validUntil: IsoDateString | null;
  supplierNote: string | null;
  respondedAt: IsoDateString | null;
  /** Set once the quotation has been accepted. */
  orderId: Id | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface CreateQuotationRequest {
  businessId?: Id;
  productId: Id;
  quantity: DecimalString;
  incoterm: Incoterm;
  destinationPort: string;
  neededBy: string;
  wantsSample?: boolean;
  notes?: string;
}

export interface RespondQuotationRequest {
  businessId?: Id;
  unitPrice: DecimalString;
  /** How many days the offer stays valid (1-60). */
  validDays: number;
  supplierNote?: string;
}

// ───────────────────────────── Orders ─────────────────────────────

export interface OrderView {
  id: Id;
  orderNumber: number;
  /** Display reference, e.g. `MK-2041`. */
  reference: string;
  quotationId: Id;
  product: ProductRef;
  buyer: PartyRef;
  supplier: SupplierRef;
  quantity: DecimalString;
  unitPrice: DecimalString;
  totalPrice: DecimalString;
  currency: string;
  incoterm: Incoterm;
  destinationPort: string;
  status: OrderStatus;
  /** Calendar date, YYYY-MM-DD. */
  eta: string;
  shippedAt: IsoDateString | null;
  deliveredAt: IsoDateString | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface UpdateOrderStatusRequest {
  businessId?: Id;
  status: 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';
  /** New expected arrival when shipping (YYYY-MM-DD). */
  eta?: string;
}

/** Display reference of an order number, e.g. 2041 -> `MK-2041`. */
export const orderReference = (orderNumber: number): string => `MK-${orderNumber}`;

// ───────────────────────────── Chat ─────────────────────────────

export interface MessageView {
  id: Id;
  conversationId: Id;
  body: string;
  /** True when the caller's side sent it. */
  mine: boolean;
  senderName: string;
  createdAt: IsoDateString;
  readAt: IsoDateString | null;
}

export interface ConversationView {
  id: Id;
  /** The other side of the conversation. */
  counterpart: PartyRef;
  lastMessage: { body: string; mine: boolean; createdAt: IsoDateString } | null;
  unreadCount: number;
  lastMessageAt: IsoDateString;
}

export interface StartConversationRequest {
  businessId?: Id;
  /** The supplier (when a buyer starts) or buyer (when a supplier starts) to talk to. */
  counterpartBusinessId: Id;
}

export interface SendMessageRequest {
  businessId?: Id;
  body: string;
}

// ───────────────────────────── Notifications ─────────────────────────────

export interface NotificationView {
  id: Id;
  kind: NotificationKind;
  title: string;
  body: string;
  /** App route to open, e.g. `/quote/<id>`. */
  href: string | null;
  read: boolean;
  createdAt: IsoDateString;
}

export interface UnreadCount {
  count: number;
}
