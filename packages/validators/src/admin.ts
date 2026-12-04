import {
  BusinessStatus,
  DocumentStatus,
  OrderStatus,
  ProductCategory,
  QuotationStatus,
  UserStatus,
} from '@makhzan/shared';
import { z } from 'zod';
import { listQuerySchema } from './pagination';

const values = <T extends string>(map: Record<string, T>) => Object.values(map) as [T, ...T[]];

export const adminUsersQuerySchema = listQuerySchema(
  ['createdAt', 'email', 'fullName', 'lastLoginAt'] as const,
  'createdAt',
).extend({ status: z.enum(values(UserStatus)).optional() });
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminBusinessesQuerySchema = listQuerySchema(
  ['createdAt', 'legalName', 'country'] as const,
  'createdAt',
).extend({ status: z.enum(values(BusinessStatus)).optional() });
export type AdminBusinessesQuery = z.infer<typeof adminBusinessesQuerySchema>;

export const adminDocumentsQuerySchema = listQuerySchema(
  ['createdAt', 'expiresAt'] as const,
  'createdAt',
).extend({ status: z.enum(values(DocumentStatus)).optional() });
export type AdminDocumentsQuery = z.infer<typeof adminDocumentsQuerySchema>;

export const adminAuditQuerySchema = listQuerySchema(['createdAt'] as const, 'createdAt');
export type AdminAuditQuery = z.infer<typeof adminAuditQuerySchema>;

// ───────────────────────────── Operations ─────────────────────────────

export const adminProductsQuerySchema = listQuerySchema(
  ['createdAt', 'name', 'priceFrom'] as const,
  'createdAt',
).extend({
  category: z.enum(values(ProductCategory)).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type AdminProductsQuery = z.infer<typeof adminProductsQuerySchema>;

export const adminQuotationsQuerySchema = listQuerySchema(['createdAt'] as const, 'createdAt').extend({
  status: z.enum(values(QuotationStatus)).optional(),
});
export type AdminQuotationsQuery = z.infer<typeof adminQuotationsQuerySchema>;

export const adminOrdersQuerySchema = listQuerySchema(
  ['createdAt', 'totalPrice', 'eta'] as const,
  'createdAt',
).extend({ status: z.enum(values(OrderStatus)).optional() });
export type AdminOrdersQuery = z.infer<typeof adminOrdersQuerySchema>;

const reason = z.string().trim().min(3, 'Give a short reason').max(500);

export const setUserStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED']),
  reason: reason.optional(),
});
export type SetUserStatusInput = z.infer<typeof setUserStatusSchema>;

export const setUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'SUPPORT', 'QUALITY_INSPECTOR', 'WAREHOUSE_MANAGER', 'BUYER', 'SUPPLIER']),
  action: z.enum(['grant', 'revoke']),
});
export type SetUserRoleInput = z.infer<typeof setUserRoleSchema>;

export const adminProductStatusSchema = z.object({ isActive: z.boolean(), reason: reason.optional() });
export type AdminProductStatusInput = z.infer<typeof adminProductStatusSchema>;

export const adminCancelOrderSchema = z.object({ reason });
export type AdminCancelOrderInput = z.infer<typeof adminCancelOrderSchema>;

export const announcementSchema = z.object({
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(3).max(1000),
  audience: z.enum(['ALL', 'BUYERS', 'SUPPLIERS', 'STAFF']),
  href: z.string().trim().max(200).optional(),
});
export type AnnouncementInput = z.infer<typeof announcementSchema>;
