import type { DecimalString, Id, IsoDateString } from './common';
import type { StatusCounts, AdminUserRow } from './dashboard';
import type { BusinessMemberRole, BusinessStatus, OrderStatus, QuotationStatus } from './enums';
import type { OrderView } from './marketplace';

/** Response of `GET /admin/users/:id`. */
export interface AdminUserDetail extends AdminUserRow {
  phone: string | null;
  emailVerifiedAt: IsoDateString | null;
  /** Sign-in sessions that can still be refreshed. */
  activeSessions: number;
  businesses: {
    id: Id;
    name: string;
    role: BusinessMemberRole;
    status: BusinessStatus;
  }[];
}

/** Response of `GET /admin/marketplace/overview`. */
export interface AdminMarketplaceOverview {
  products: { total: number; active: number };
  quotations: StatusCounts<QuotationStatus>;
  orders: StatusCounts<OrderStatus>;
  /** Value of every order that is not cancelled, and of the delivered ones, in USD. */
  orderValue: DecimalString;
  deliveredValue: DecimalString;
  /** Orders created per day for the last 7 days (oldest first). */
  ordersPerDay: { date: string; count: number }[];
  topSuppliers: { id: Id; name: string; orders: number; value: DecimalString }[];
  recentOrders: OrderView[];
}

export type AnnouncementAudience = 'ALL' | 'BUYERS' | 'SUPPLIERS' | 'STAFF';

export interface AnnouncementResult {
  recipients: number;
}
