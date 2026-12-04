import { Incoterm, ProductCategory } from '@makhzan/shared';
import { z } from 'zod';
import { currencyCodeSchema, decimalStringSchema, idSchema } from './common';
import { optionalText, requiredText } from './form';
import { listQuerySchema, paginationQuerySchema } from './pagination';

const values = <T extends string>(map: Record<string, T>) => Object.values(map) as [T, ...T[]];

const money = decimalStringSchema({ precision: 18, scale: 2 });
const tonnes = decimalStringSchema({ precision: 14, scale: 2 });

const businessId = idSchema.optional();

// ───────────────────────────── Products ─────────────────────────────

const productFields = {
  name: requiredText('Name', { max: 200 }),
  category: z.enum(values(ProductCategory), { error: 'Choose a category' }),
  description: optionalText('Description', 2000),
  origin: optionalText('Origin', 100),
  packaging: optionalText('Packaging', 100),
  priceFrom: money.refine((v) => Number(v) > 0, 'Price must be above zero'),
  priceTo: money.refine((v) => Number(v) > 0, 'Price must be above zero'),
  currency: currencyCodeSchema.optional(),
  moq: tonnes.refine((v) => Number(v) > 0, 'Minimum order must be above zero'),
  leadTimeMinDays: z.number().int().min(0).max(365),
  leadTimeMaxDays: z.number().int().min(0).max(365),
};

export const createProductSchema = z
  .object({ businessId, ...productFields })
  .refine((v) => Number(v.priceTo) >= Number(v.priceFrom), {
    path: ['priceTo'],
    error: 'Highest price must not be below the lowest',
  })
  .refine((v) => v.leadTimeMaxDays >= v.leadTimeMinDays, {
    path: ['leadTimeMaxDays'],
    error: 'Longest lead time must not be below the shortest',
  });
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    businessId,
    name: productFields.name.optional(),
    category: productFields.category.optional(),
    description: productFields.description,
    origin: productFields.origin,
    packaging: productFields.packaging,
    priceFrom: productFields.priceFrom.optional(),
    priceTo: productFields.priceTo.optional(),
    currency: productFields.currency,
    moq: productFields.moq.optional(),
    leadTimeMinDays: productFields.leadTimeMinDays.optional(),
    leadTimeMaxDays: productFields.leadTimeMaxDays.optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (v) => Object.entries(v).some(([k, x]) => k !== 'businessId' && x !== undefined),
    'Provide at least one field to update',
  );
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const listProductsQuerySchema = listQuerySchema(
  ['createdAt', 'priceFrom', 'name'] as const,
  'createdAt',
).extend({
  category: z.enum(values(ProductCategory)).optional(),
  maxMoq: tonnes.optional(),
  maxPrice: money.optional(),
  /** Supplier console: list the caller's own listings, active or not. */
  mine: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  businessId,
});
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;

// ───────────────────────────── Quotations ─────────────────────────────

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const createQuotationSchema = z.object({
  businessId,
  productId: idSchema,
  quantity: tonnes.refine((v) => Number(v) > 0, 'Quantity must be above zero'),
  incoterm: z.enum(values(Incoterm), { error: 'Choose FOB, CFR or CIF' }),
  destinationPort: requiredText('Destination port', { max: 100 }),
  neededBy: isoDate,
  wantsSample: z.boolean().optional(),
  notes: optionalText('Notes', 2000),
});
export type CreateQuotationInput = z.infer<typeof createQuotationSchema>;

export const respondQuotationSchema = z.object({
  businessId,
  unitPrice: money.refine((v) => Number(v) > 0, 'Price must be above zero'),
  validDays: z.number().int().min(1).max(60),
  supplierNote: optionalText('Note', 2000),
});
export type RespondQuotationInput = z.infer<typeof respondQuotationSchema>;

/** Which side's view a list/detail is read from, and which business when the caller has several. */
export const tradeQuerySchema = z.object({
  businessId,
  side: z.enum(['BUYER', 'SUPPLIER']).optional(),
});
export type TradeQuery = z.infer<typeof tradeQuerySchema>;

export const listQuotationsQuerySchema = paginationQuerySchema.extend({
  businessId,
  side: z.enum(['BUYER', 'SUPPLIER']).optional(),
  status: z
    .enum(['REQUESTED', 'QUOTED', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED'])
    .optional(),
});
export type ListQuotationsQuery = z.infer<typeof listQuotationsQuerySchema>;

// ───────────────────────────── Orders ─────────────────────────────

export const listOrdersQuerySchema = paginationQuerySchema.extend({
  businessId,
  side: z.enum(['BUYER', 'SUPPLIER']).optional(),
  status: z.enum(['PREPARING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED']).optional(),
});
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

export const updateOrderStatusSchema = z.object({
  businessId,
  status: z.enum(['IN_TRANSIT', 'DELIVERED', 'CANCELLED']),
  eta: isoDate.optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;

// ───────────────────────────── Chat ─────────────────────────────

export const startConversationSchema = z.object({
  businessId,
  counterpartBusinessId: idSchema,
});
export type StartConversationInput = z.infer<typeof startConversationSchema>;

export const sendMessageSchema = z.object({
  businessId,
  body: requiredText('Message', { max: 4000 }),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const listMessagesQuerySchema = paginationQuerySchema.extend({
  businessId,
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type ListMessagesQuery = z.infer<typeof listMessagesQuerySchema>;

export const listConversationsQuerySchema = paginationQuerySchema.extend({ businessId });
export type ListConversationsQuery = z.infer<typeof listConversationsQuerySchema>;

export const listNotificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
