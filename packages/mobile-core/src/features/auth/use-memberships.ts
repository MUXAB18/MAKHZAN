import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { getAppConfig } from '../../config/app-config';

export const membershipsKey = ['memberships'] as const;

/** `getBusinessMemberships()`: the signed-in user's businesses (accepted and invited). Cancels on unmount. */
export function useMemberships() {
  return useQuery({
    queryKey: membershipsKey,
    queryFn: ({ signal }) => api.businesses.memberships({ signal }),
    // This app only shows businesses that can act on its side of the marketplace.
    select: (all) => {
      const { role } = getAppConfig();
      return all.filter((b) => b.businessType === role || b.businessType === 'BOTH');
    },
    retry: 1,
  });
}
