import { Icon, Panel, StatusBadge, pillButton } from '@makhzan/ui';
import type { AdminBusinessRow, AdminDocumentRow, AdminUserRow } from '@makhzan/shared';
import Link from 'next/link';
import { formatDate, initials, titleCase } from '@/lib/format';

const viewAll = (href: string) => (
  <Link href={href} className={pillButton}>
    View all
  </Link>
);

const empty = (text: string) => <p className="py-6 text-center text-sm text-slate-400">{text}</p>;

export function DocumentsAwaitingReview({ documents }: { documents: AdminDocumentRow[] }) {
  return (
    <Panel title="Documents awaiting review" action={viewAll('/documents?status=PENDING')}>
      {documents.length === 0 ? (
        empty('Nothing waiting for review.')
      ) : (
        <ul className="flex flex-col gap-3">
          {documents.map((d) => (
            <li key={d.id} className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-warning-50 text-warning-700">
                <Icon name="file" size={16} />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-medium text-slate-900">{d.fileName}</p>
                <p className="truncate text-[11px] text-slate-400">
                  {d.businessName} · {titleCase(d.type)}
                </p>
              </div>
              <span className="hidden text-[11px] text-slate-400 sm:block">
                {formatDate(d.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function RecentBusinesses({ businesses }: { businesses: AdminBusinessRow[] }) {
  return (
    <Panel title="Recent businesses" action={viewAll('/businesses')}>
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
                <p className="truncate text-[11px] text-slate-400">
                  {b.kinds.map(titleCase).join(' & ') || 'No profile'} · {b.country}
                </p>
              </div>
              <StatusBadge status={b.status} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function LatestUsers({ users }: { users: AdminUserRow[] }) {
  return (
    <Panel title="Latest users" action={viewAll('/users')}>
      {users.length === 0 ? (
        empty('No users yet.')
      ) : (
        <ul className="flex flex-col gap-3">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-leaf-400/25 text-[11px] font-semibold text-forest-800">
                {initials(u.fullName)}
              </span>
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-slate-900">{u.fullName}</p>
                <p className="truncate text-[11px] text-slate-400">{u.email}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
