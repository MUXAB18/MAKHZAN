import { Icon } from '@makhzan/ui';
import Link from 'next/link';
import type { PaginationMeta } from '@makhzan/shared';
import { titleCase } from '@/lib/format';
import type { ListQuery } from '@/lib/list';

const field =
  'h-10 rounded-full border border-slate-200 bg-white px-4 text-sm text-slate-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30';

interface ListControlsProps {
  action: string;
  query: ListQuery;
  statuses?: readonly string[];
  placeholder: string;
}

/** Plain GET form: filters live in the URL, so lists are linkable and need no client JavaScript. */
export function ListControls({ action, query, statuses, placeholder }: ListControlsProps) {
  return (
    <form action={action} className="mb-4 flex flex-wrap items-center gap-3">
      <label className="relative min-w-60 flex-1 sm:max-w-sm">
        <Icon
          name="search"
          size={15}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          name="search"
          defaultValue={query.search}
          placeholder={placeholder}
          aria-label={placeholder}
          className={`${field} w-full pl-10`}
        />
      </label>
      {statuses ? (
        <select
          name="status"
          defaultValue={query.status ?? ''}
          aria-label="Status"
          className={field}
        >
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {titleCase(s)}
            </option>
          ))}
        </select>
      ) : null}
      <button
        type="submit"
        className="h-10 rounded-full bg-forest-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-forest-900"
      >
        Apply
      </button>
      {query.search || query.status ? (
        <Link href={action} className="text-sm text-slate-500 underline-offset-2 hover:underline">
          Clear
        </Link>
      ) : null}
    </form>
  );
}

export function Pager({
  path,
  query,
  meta,
}: {
  path: string;
  query: ListQuery;
  meta: PaginationMeta;
}) {
  const href = (page: number) => {
    const params = new URLSearchParams();
    if (query.search) params.set('search', query.search);
    if (query.status) params.set('status', query.status);
    if (page > 1) params.set('page', String(page));
    const text = params.toString();
    return text ? `${path}?${text}` : path;
  };
  const link =
    'rounded-full border border-slate-200 px-4 py-1.5 text-sm text-slate-700 hover:bg-brand-50';
  const off = 'rounded-full border border-slate-100 px-4 py-1.5 text-sm text-slate-300';

  return (
    <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
      <span>
        {meta.totalItems} {meta.totalItems === 1 ? 'record' : 'records'} · page {meta.page} of{' '}
        {meta.totalPages}
      </span>
      <div className="flex gap-2">
        {meta.page > 1 ? (
          <Link href={href(meta.page - 1)} className={link}>
            Previous
          </Link>
        ) : (
          <span className={off}>Previous</span>
        )}
        {meta.page < meta.totalPages ? (
          <Link href={href(meta.page + 1)} className={link}>
            Next
          </Link>
        ) : (
          <span className={off}>Next</span>
        )}
      </div>
    </div>
  );
}
