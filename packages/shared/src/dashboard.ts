import type { Id, IsoDateString } from './common';
import type {
  BusinessMemberRole,
  BusinessStatus,
  DocumentStatus,
  DocumentType,
  UserStatus,
} from './enums';

/** Roles held by customers. Every other role is staff and may only use the admin console. */
export const CUSTOMER_ROLES = ['BUYER', 'SUPPLIER'] as const;

export type BusinessKind = 'BUYER' | 'SUPPLIER';

export interface AdminUserRow {
  id: Id;
  email: string;
  fullName: string;
  status: UserStatus;
  roles: string[];
  lastLoginAt: IsoDateString | null;
  createdAt: IsoDateString;
}

export interface AdminBusinessRow {
  id: Id;
  legalName: string;
  tradeName: string | null;
  country: string;
  city: string | null;
  status: BusinessStatus;
  kinds: BusinessKind[];
  memberCount: number;
  createdAt: IsoDateString;
}

export interface AdminDocumentRow {
  id: Id;
  businessId: Id;
  businessName: string;
  type: DocumentType;
  status: DocumentStatus;
  fileName: string;
  expiresAt: IsoDateString | null;
  createdAt: IsoDateString;
}

export interface AdminAuditRow {
  id: Id;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: IsoDateString;
}

export type StatusCounts<S extends string> = { total: number; byStatus: Record<S, number> };

/** Response of `GET /admin/overview`. */
export interface AdminOverview {
  users: StatusCounts<UserStatus>;
  businesses: StatusCounts<BusinessStatus>;
  documents: StatusCounts<DocumentStatus>;
  /** New accounts per day for the last 7 days (oldest first), `date` is `YYYY-MM-DD` (UTC). */
  signups: { date: string; count: number }[];
  recentUsers: AdminUserRow[];
  recentBusinesses: AdminBusinessRow[];
  pendingDocuments: AdminDocumentRow[];
}

export interface MyBusiness {
  id: Id;
  legalName: string;
  country: string;
  status: BusinessStatus;
  kinds: BusinessKind[];
  memberRole: BusinessMemberRole;
}

export interface MyDocument {
  id: Id;
  businessId: Id;
  businessName: string;
  type: DocumentType;
  status: DocumentStatus;
  fileName: string;
  expiresAt: IsoDateString | null;
  rejectionReason: string | null;
  createdAt: IsoDateString;
}

/** Response of `GET /me/dashboard`: only data the caller is entitled to see. */
export interface MyDashboard {
  businesses: MyBusiness[];
  documents: StatusCounts<DocumentStatus>;
  recentDocuments: MyDocument[];
}
