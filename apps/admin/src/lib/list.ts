import { ApiError } from '@makhzan/api-client';
import { redirect } from 'next/navigation';

type Query = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export interface ListQuery {
  page: number;
  search?: string;
  status?: string;
}

/** Reads `?page=&search=&status=` from the URL, ignoring anything malformed or not allow-listed. */
export function parseListQuery(query: Query, statuses: readonly string[] = []): ListQuery {
  const page = Number.parseInt(first(query.page) ?? '1', 10);
  const search = first(query.search)?.trim().slice(0, 100);
  const status = first(query.status);
  return {
    page: Number.isFinite(page) && page > 0 ? page : 1,
    search: search || undefined,
    status: status && statuses.includes(status) ? status : undefined,
  };
}

export type Loaded<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

/** Runs an API call and turns failures into a message the page can show instead of crashing. */
export async function load<T>(call: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { data: await call() };
  } catch (error) {
    // The session died between the layout check and this call (revoked, expired): back to sign-in.
    if (error instanceof ApiError && error.isUnauthorized) redirect('/login?reason=expired');
    if (error instanceof ApiError && error.isForbidden) {
      return { error: 'Your role does not allow viewing this data.' };
    }
    if (error instanceof ApiError) return { error: error.message };
    return { error: 'The API could not be reached. Please try again.' };
  }
}
