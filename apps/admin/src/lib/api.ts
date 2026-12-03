import { ApiClient } from '@makhzan/api-client';
import { env } from '@/config/env';
import { readSession } from './session';

/** Short timeout: dashboards should degrade quickly, not hang. */
const TIMEOUT_MS = 8_000;

/** Unauthenticated client (login, public health). */
export const publicApi = new ApiClient({ baseUrl: env.apiUrl, timeoutMs: TIMEOUT_MS });

/** Client that sends the signed-in user's access token (read from the httpOnly cookie). */
export async function getApi(): Promise<ApiClient> {
  const { accessToken } = await readSession();
  return new ApiClient({
    baseUrl: env.apiUrl,
    timeoutMs: TIMEOUT_MS,
    tokenProvider: { getAccessToken: () => accessToken },
  });
}
