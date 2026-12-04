import type { Id, IsoDateString, DecimalString } from './common';
import type {
  BusinessMemberRole,
  BusinessStatus,
  BusinessType,
  DocumentStatus,
  DocumentType,
  MembershipStatus,
} from './enums';

// ───────────────────────────── Business-level permissions ─────────────────────────────

/** What a member may do inside ONE business. Derived from their role in that business only. */
export const BusinessPermission = {
  BUSINESS_READ: 'business:read',
  BUSINESS_UPDATE: 'business:update',
  MEMBER_READ: 'member:read',
  MEMBER_MANAGE: 'member:manage',
  PROFILE_MANAGE: 'profile:manage',
  DOCUMENT_MANAGE: 'document:manage',
  VERIFICATION_SUBMIT: 'verification:submit',
  /** Request/answer quotations, manage products, update orders and message counterparties. */
  TRADE_MANAGE: 'trade:manage',
} as const;
export type BusinessPermission = (typeof BusinessPermission)[keyof typeof BusinessPermission];

const managerPermissions = Object.values(BusinessPermission);

/**
 * OWNER and ADMIN may manage the business, its profile, documents and members (ADMINs only below
 * their own level, see docs/API.md); MEMBER is read-only.
 */
export const BUSINESS_ROLE_PERMISSIONS: Record<BusinessMemberRole, readonly BusinessPermission[]> =
  {
    OWNER: managerPermissions,
    ADMIN: managerPermissions,
    MEMBER: [BusinessPermission.BUSINESS_READ, BusinessPermission.MEMBER_READ],
  };

export const businessPermissionsFor = (role: BusinessMemberRole): BusinessPermission[] => [
  ...BUSINESS_ROLE_PERMISSIONS[role],
];

/** Which platform role a business type needs its members to hold. */
export const rolesForBusinessType = (type: BusinessType): ('BUYER' | 'SUPPLIER')[] =>
  type === 'BOTH' ? ['BUYER', 'SUPPLIER'] : [type];

// ───────────────────────────── Views returned by the API ─────────────────────────────

export interface BusinessSummary {
  id: Id;
  legalName: string;
  displayName: string | null;
  businessType: BusinessType;
  country: string;
  city: string | null;
  verificationStatus: BusinessStatus;
  /** The caller's own role and membership state in this business. */
  myRole: BusinessMemberRole | null;
  myMembershipStatus: MembershipStatus | null;
  createdAt: IsoDateString;
}

export interface BusinessDetail extends BusinessSummary {
  address: string | null;
  website: string | null;
  email: string | null;
  phone: string | null;
  taxNumber: string | null;
  registrationNumber: string | null;
  hasBuyerProfile: boolean;
  hasSupplierProfile: boolean;
  /** Present when status is REJECTED or SUSPENDED. */
  rejectionReason: string | null;
  submittedAt: IsoDateString | null;
  reviewedAt: IsoDateString | null;
  /** Permissions the caller holds in this business (empty for read-only platform staff). */
  myPermissions: BusinessPermission[];
  updatedAt: IsoDateString;
}

export interface BusinessMemberView {
  id: Id;
  userId: Id;
  name: string;
  email: string;
  role: BusinessMemberRole;
  membershipStatus: MembershipStatus;
  joinedAt: IsoDateString | null;
  invitedAt: IsoDateString;
}

export interface BuyerProfileView {
  businessId: Id;
  preferredCommodities: string[];
  destinationCountries: string[];
  /** Metric tonnes per month. */
  monthlyPurchaseVolume: DecimalString | null;
  purchaseRequirements: string | null;
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

export interface SupplierProfileView {
  businessId: Id;
  exportExperienceYears: number | null;
  availableCommodities: string[];
  /** Metric tonnes per month. */
  monthlySupplyCapacity: DecimalString | null;
  operatingMarkets: string[];
  certifications: string[];
  createdAt: IsoDateString;
  updatedAt: IsoDateString;
}

/** Response of `GET /buyers/profile` and `GET /suppliers/profile`. */
export interface BuyerProfileResponse {
  business: BusinessDetail;
  profile: BuyerProfileView;
}
export interface SupplierProfileResponse {
  business: BusinessDetail;
  profile: SupplierProfileView;
}

export interface BusinessDocumentView {
  id: Id;
  businessId: Id;
  documentType: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: DocumentStatus;
  rejectionReason: string | null;
  issuedAt: IsoDateString | null;
  expiresAt: IsoDateString | null;
  uploadedAt: IsoDateString;
  reviewedAt: IsoDateString | null;
}

export interface VerificationState {
  businessId: Id;
  verificationStatus: BusinessStatus;
  rejectionReason: string | null;
  submittedAt: IsoDateString | null;
  reviewedAt: IsoDateString | null;
  documents: BusinessDocumentView[];
}

/** One row of the administrators' verification queue. */
export interface VerificationQueueItem {
  id: Id;
  legalName: string;
  businessType: BusinessType;
  country: string;
  verificationStatus: BusinessStatus;
  submittedAt: IsoDateString | null;
  documentCount: number;
  pendingDocumentCount: number;
}

// ───────────────────────────── Request bodies (what clients send) ─────────────────────────────
//
// Plain types so `@makhzan/api-client` needs nothing but this package. They mirror the Zod schemas
// in `@makhzan/validators` (compile-time checks there fail if the two ever drift apart); clients
// should still validate forms with those schemas before sending.

export interface CreateBusinessRequest {
  legalName: string;
  businessType: BusinessType;
  /** ISO 3166-1 alpha-2. */
  country: string;
  displayName?: string;
  city?: string;
  address?: string;
  website?: string;
  email?: string;
  /** E.164, e.g. `+971501234567`. */
  phone?: string;
  taxNumber?: string;
  registrationNumber?: string;
}

/** `null` clears an optional field; omitted fields are left unchanged. */
export interface UpdateBusinessRequest {
  legalName?: string;
  country?: string;
  displayName?: string | null;
  city?: string | null;
  address?: string | null;
  website?: string | null;
  email?: string | null;
  phone?: string | null;
  taxNumber?: string | null;
  registrationNumber?: string | null;
}

export interface InviteMemberRequest {
  email: string;
  role?: BusinessMemberRole;
}

export interface UpdateMemberRequest {
  role?: BusinessMemberRole;
  membershipStatus?: 'ACTIVE' | 'SUSPENDED';
}

export interface CreateBuyerProfileRequest {
  businessId: Id;
  preferredCommodities?: string[];
  destinationCountries?: string[];
  /** Metric tonnes per month, as a decimal string (max 2 decimals). */
  monthlyPurchaseVolume?: DecimalString;
  purchaseRequirements?: string;
}

export interface UpdateBuyerProfileRequest {
  businessId?: Id;
  preferredCommodities?: string[];
  destinationCountries?: string[];
  monthlyPurchaseVolume?: DecimalString | null;
  purchaseRequirements?: string | null;
  /** Business contact details to update in the same transaction. */
  business?: UpdateBusinessRequest;
}

export interface CreateSupplierProfileRequest {
  businessId: Id;
  exportExperienceYears?: number;
  availableCommodities?: string[];
  /** Metric tonnes per month, as a decimal string (max 2 decimals). */
  monthlySupplyCapacity?: DecimalString;
  operatingMarkets?: string[];
  certifications?: string[];
}

export interface UpdateSupplierProfileRequest {
  businessId?: Id;
  exportExperienceYears?: number | null;
  availableCommodities?: string[];
  monthlySupplyCapacity?: DecimalString | null;
  operatingMarkets?: string[];
  certifications?: string[];
  business?: UpdateBusinessRequest;
}

export interface RegisterDocumentRequest {
  documentType: DocumentType;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  /** ISO 8601 dates. */
  issuedAt?: string;
  expiresAt?: string;
}
