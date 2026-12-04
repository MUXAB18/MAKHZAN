import { Icon, StatusBadge } from '@makhzan/ui';
import type { AdminBusinessRow, AdminDocumentRow, AdminUserRow } from '@makhzan/shared';
import Link from 'next/link';
import { formatDate, initials, titleCase } from '@/lib/format';

const empty = (text: string) => <p className="py-6 text-center text-sm text-slate-400">{text}</p>;

const card = 'rounded-3xl bg-white p-3 shadow-sm';

/** "Need review": documents waiting for an admin decision, as a compact list card. */
export function NeedReview({ documents }: { documents: AdminDocumentRow[] }) {
  return (
    <div className={card}>
      {documents.length === 0 ? (
        empty('Nothing waiting for review.')
      ) : (
        <ul className="flex flex-col">
          {documents.slice(0, 4).map((d) => (
            <li key={d.id}>
              <Link
                href="/documents?status=PENDING"
                className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-[#f4f6f2]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-warning-50 text-warning-700">
                  <Icon name="file" size={16} />
                </span>
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-sm font-medium text-slate-900">{d.fileName}</p>
                  <p className="truncate text-xs text-slate-400">
                    {d.businessName} · {titleCase(d.type)}
                  </p>
                </div>
                <span className="hidden text-[11px] text-slate-400 sm:block">
                  {formatDate(d.createdAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/documents?status=PENDING"
        className="mt-2 block rounded-xl border border-slate-200 py-2.5 text-center text-sm font-medium text-slate-800 transition-colors hover:bg-[#f4f6f2]"
      >
        Review documents
      </Link>
    </div>
  );
}

export function RecentBusinesses({ businesses }: { businesses: AdminBusinessRow[] }) {
  return (
    <div className={`${card} p-5`}>
      {businesses.length === 0 ? (
        empty('No businesses yet.')
      ) : (
        <ul className="flex flex-col gap-4">
          {businesses.map((b) => (
            <li key={b.id} className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-forest-900">
                {initials(b.legalName)}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-medium text-slate-900">{b.legalName}</p>
                <p className="truncate text-xs text-slate-400">
                  {b.kinds.map(titleCase).join(' & ') || 'No profile'} · {b.country}
                </p>
              </div>
              <StatusBadge status={b.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LatestUsers({ users }: { users: AdminUserRow[] }) {
  return (
    <div className={`${card} p-5`}>
      {users.length === 0 ? (
        empty('No users yet.')
      ) : (
        <ul className="flex flex-col gap-4">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-leaf-400/25 text-xs font-semibold text-forest-800">
                {initials(u.fullName)}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-slate-900">{u.fullName}</p>
                <p className="truncate text-xs text-slate-400">{u.email}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
