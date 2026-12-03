import type { Business, BusinessMember } from '@makhzan/database';
import {
  businessPermissionsFor,
  type BusinessDetail,
  type BusinessPermission,
  type BusinessSummary,
} from '@makhzan/shared';
import type { BusinessWithProfiles } from './business-access.service.js';

type Membership = Pick<BusinessMember, 'role' | 'status'> | null;

/** Public shape of a business. Internal columns (deletedAt, reviewer id, …) are never copied. */
export function toBusinessSummary(business: Business, membership: Membership): BusinessSummary {
  return {
    id: business.id,
    legalName: business.legalName,
    displayName: business.tradeName,
    businessType: business.type,
    country: business.country,
    city: business.city,
    verificationStatus: business.status,
    myRole: membership?.role ?? null,
    myMembershipStatus: membership?.status ?? null,
    createdAt: business.createdAt.toISOString(),
  };
}

export function toBusinessDetail(
  business: BusinessWithProfiles,
  membership: Membership,
  permissions?: BusinessPermission[],
): BusinessDetail {
  return {
    ...toBusinessSummary(business, membership),
    address: business.addressLine,
    website: business.website,
    email: business.email,
    phone: business.phone,
    taxNumber: business.taxNumber,
    registrationNumber: business.registrationNumber,
    hasBuyerProfile: business.buyerProfile !== null,
    hasSupplierProfile: business.supplierProfile !== null,
    rejectionReason: business.rejectionReason,
    submittedAt: business.submittedAt?.toISOString() ?? null,
    reviewedAt: business.reviewedAt?.toISOString() ?? null,
    myPermissions:
      permissions ??
      (membership?.status === 'ACTIVE' ? businessPermissionsFor(membership.role) : []),
    updatedAt: business.updatedAt.toISOString(),
  };
}
