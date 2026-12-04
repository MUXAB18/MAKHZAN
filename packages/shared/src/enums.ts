/**
 * Domain enums that clients need but cannot import from Prisma (frontends must never depend on
 * the database package). Each mirrors an enum in packages/database/prisma/schema.prisma; the
 * parity test in services/api fails if the two ever drift apart.
 */

export const UserStatus = {
  PENDING_VERIFICATION: 'PENDING_VERIFICATION',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  DISABLED: 'DISABLED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

/** Verification workflow of a business: see docs/API.md. */
export const BusinessStatus = {
  NOT_SUBMITTED: 'NOT_SUBMITTED',
  PENDING_REVIEW: 'PENDING_REVIEW',
  UNDER_REVIEW: 'UNDER_REVIEW',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type BusinessStatus = (typeof BusinessStatus)[keyof typeof BusinessStatus];

export const BusinessType = {
  BUYER: 'BUYER',
  SUPPLIER: 'SUPPLIER',
  BOTH: 'BOTH',
} as const;
export type BusinessType = (typeof BusinessType)[keyof typeof BusinessType];

export const MembershipStatus = {
  INVITED: 'INVITED',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type MembershipStatus = (typeof MembershipStatus)[keyof typeof MembershipStatus];

export const BusinessMemberRole = {
  OWNER: 'OWNER',
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
} as const;
export type BusinessMemberRole = (typeof BusinessMemberRole)[keyof typeof BusinessMemberRole];

export const DocumentType = {
  BUSINESS_REGISTRATION: 'BUSINESS_REGISTRATION',
  TAX_CERTIFICATE: 'TAX_CERTIFICATE',
  EXPORT_LICENSE: 'EXPORT_LICENSE',
  IMPORT_LICENSE: 'IMPORT_LICENSE',
  PHYTOSANITARY_CERTIFICATE: 'PHYTOSANITARY_CERTIFICATE',
  QUALITY_CERTIFICATE: 'QUALITY_CERTIFICATE',
  BANK_LETTER: 'BANK_LETTER',
  OTHER: 'OTHER',
} as const;
export type DocumentType = (typeof DocumentType)[keyof typeof DocumentType];

export const DocumentStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
} as const;
export type DocumentStatus = (typeof DocumentStatus)[keyof typeof DocumentStatus];

/** Which application a session belongs to. Customers use MOBILE or WEB; staff use ADMIN. */
export const ClientType = {
  MOBILE: 'MOBILE',
  WEB: 'WEB',
  ADMIN: 'ADMIN',
} as const;
export type ClientType = (typeof ClientType)[keyof typeof ClientType];

export const ProductCategory = {
  RICE: 'RICE',
  FRUIT: 'FRUIT',
  SPICES: 'SPICES',
  CITRUS: 'CITRUS',
  OTHER: 'OTHER',
} as const;
export type ProductCategory = (typeof ProductCategory)[keyof typeof ProductCategory];

export const Incoterm = { FOB: 'FOB', CFR: 'CFR', CIF: 'CIF' } as const;
export type Incoterm = (typeof Incoterm)[keyof typeof Incoterm];

export const QuotationStatus = {
  REQUESTED: 'REQUESTED',
  QUOTED: 'QUOTED',
  ACCEPTED: 'ACCEPTED',
  DECLINED: 'DECLINED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
} as const;
export type QuotationStatus = (typeof QuotationStatus)[keyof typeof QuotationStatus];

export const OrderStatus = {
  PREPARING: 'PREPARING',
  IN_TRANSIT: 'IN_TRANSIT',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const NotificationKind = {
  QUOTE: 'QUOTE',
  ORDER: 'ORDER',
  MESSAGE: 'MESSAGE',
  SYSTEM: 'SYSTEM',
} as const;
export type NotificationKind = (typeof NotificationKind)[keyof typeof NotificationKind];

/** All shared enums by name, used by the database parity test. */
export const sharedEnums = {
  UserStatus,
  BusinessStatus,
  BusinessType,
  MembershipStatus,
  BusinessMemberRole,
  DocumentType,
  DocumentStatus,
  ClientType,
  ProductCategory,
  Incoterm,
  QuotationStatus,
  OrderStatus,
  NotificationKind,
} as const;
