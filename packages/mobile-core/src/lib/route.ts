import type { SessionStatus } from '../stores/session-store';

export type Area = 'auth' | 'app';

/**
 * Where a visitor of `area` must be sent given the session state, or null to stay. Pure so the
 * protected-route rules are unit-tested; the route layouts just apply the answer.
 *  - restoring/offline: nobody is redirected (a loading or retry screen is shown instead)
 *  - signed-in users never see the auth screens; signed-out users never see the app
 */
export function redirectFor(
  status: SessionStatus,
  area: Area,
): '/(auth)/welcome' | '/(app)' | null {
  if (status === 'signed-in') return area === 'auth' ? '/(app)' : null;
  if (status === 'signed-out') return area === 'app' ? '/(auth)/welcome' : null;
  return null;
}
