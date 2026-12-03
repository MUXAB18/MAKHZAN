import type { BusinessSummary } from './business';

export type AccountIntent = 'BUYER' | 'SUPPLIER';
export type BusinessArea = 'buyer' | 'supplier';

/** Where an authenticated user belongs next. Pure function: all three apps route with it. */
export type PostLoginDestination =
  /** No active business yet: create one (or accept an invitation, listed in `invitations`). */
  | { kind: 'onboarding'; invitations: BusinessSummary[] }
  /** Several active businesses and none chosen yet. */
  | { kind: 'select-business'; businesses: BusinessSummary[] }
  /** Ready: open the buyer or supplier area for this business. */
  | { kind: 'home'; business: BusinessSummary; area: BusinessArea };

export interface ResolveOptions {
  /** A previously chosen business id; honoured only if the user is still an ACTIVE member. */
  selectedBusinessId?: string | null;
  /** What the user said they are (`select-role` step); decides the area of a BOTH business. */
  preferredType?: AccountIntent | null;
}

export const areaFor = (
  business: BusinessSummary,
  preferred?: AccountIntent | null,
): BusinessArea => {
  if (business.businessType === 'SUPPLIER') return 'supplier';
  if (business.businessType === 'BUYER') return 'buyer';
  return preferred === 'SUPPLIER' ? 'supplier' : 'buyer';
};

/**
 * Decides the post-login route from the caller's memberships (`GET /businesses`). Suspended
 * memberships are ignored (the API refuses them anyway); pending invitations are surfaced.
 */
export function resolveDestination(
  memberships: readonly BusinessSummary[],
  { selectedBusinessId, preferredType }: ResolveOptions = {},
): PostLoginDestination {
  const active = memberships.filter((m) => m.myMembershipStatus === 'ACTIVE');
  const invitations = memberships.filter((m) => m.myMembershipStatus === 'INVITED');

  if (active.length === 0) return { kind: 'onboarding', invitations };

  const chosen = selectedBusinessId ? active.find((b) => b.id === selectedBusinessId) : undefined;
  const business = chosen ?? (active.length === 1 ? active[0] : undefined);
  if (business) return { kind: 'home', business, area: areaFor(business, preferredType) };

  return { kind: 'select-business', businesses: active };
}

/** Copy for the buyer/supplier choice, shared so the three apps describe the roles identically. */
export const ACCOUNT_TYPES: Record<
  AccountIntent,
  { title: string; description: string; points: string[] }
> = {
  BUYER: {
    title: 'Buyer',
    description: 'An international business purchasing agricultural commodities.',
    points: [
      'Discover verified Pakistani suppliers',
      'Describe the commodities and volumes you need',
      'Invite your purchasing team',
    ],
  },
  SUPPLIER: {
    title: 'Supplier',
    description: 'A Pakistani producer or exporter selling agricultural commodities.',
    points: [
      'Present your company and export capacity',
      'Get verified to build trust with buyers',
      'Invite your sales team',
    ],
  },
};
