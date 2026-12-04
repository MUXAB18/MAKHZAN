import { Icon, StatusBadge, type IconName } from '@makhzan/ui';
import type {
  AdminBusinessRow,
  AdminMarketplaceOverview,
  AdminOverview,
} from '@makhzan/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { formatDate, formatUsd, initials, titleCase } from '@/lib/format';

export const card = 'rounded-[1.75rem] bg-white p-5 shadow-sm';

const dark = 'rounded-full bg-forest-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-forest-950';
const soft = 'rounded-full bg-[#f1f3ef] px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-[#e6eae2]';

/** Big headline card with two actions and a strip of directory mini-cards, like a "total balance" card. */
export function PlatformCard({
  data,
  market,
}: {
  data: AdminOverview;
  market?: AdminMarketplaceOverview;
}) {
  const pending = data.documents.byStatus.PENDING;
  const delivered = market ? formatUsd(market.deliveredValue) : null;
  const minis: { label: string; value: number; chip: string; ok: boolean; href: string }[] = [
    { label: 'Users', value: data.users.total, chip: `${data.users.byStatus.ACTIVE} active`, ok: true, href: '/users' },
    {
      label: 'Businesses',
      value: data.businesses.total,
      chip: `${data.businesses.byStatus.PENDING_REVIEW} to verify`,
      ok: data.businesses.byStatus.PENDING_REVIEW === 0,
      href: '/verification',
    },
    { label: 'Documents', value: data.documents.total, chip: `${pending} pending`, ok: pending === 0, href: '/documents' },
  ];

  return (
    <div className={`${card} flex flex-col gap-5`}>
      <div>
        <p className="text-sm text-slate-500">{market ? 'Total order value' : 'Total users'}</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight text-slate-900">
          {market ? formatUsd(market.orderValue) : data.users.total}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {delivered ? (
            <>
              <span className="rounded-full bg-success-50 px-2 py-0.5 font-medium text-success-700">
                {delivered}
              </span>{' '}
              delivered so far
            </>
          ) : (
            'Everyone on the platform'
          )}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Link href="/verification" className={`${dark} text-center`}>
          Review queue
        </Link>
        <Link href="/announcements" className={`${soft} text-center`}>
          Announce
        </Link>
      </div>
      <div className="rounded-2xl bg-[#f6f7f4] p-3">
        <p className="mb-2 px-1 text-xs text-slate-500">
          <span className="font-medium text-slate-800">Directory</span> · 3 sections
        </p>
        <div className="grid grid-cols-3 gap-2">
          {minis.map((m) => (
            <Link key={m.label} href={m.href} className="lift rounded-xl bg-white p-3">
              <p className="text-xs font-semibold text-slate-700">{m.label}</p>
              <p className="mt-1.5 text-base font-semibold text-slate-900">{m.value}</p>
              <p className={`mt-0.5 text-[10px] ${m.ok ? 'text-success-700' : 'text-warning-700'}`}>{m.chip}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Small stat tile with an icon chip and a trend pill. The first one is filled with the brand green. */
export function StatTile({
  label,
  value,
  pill,
  icon,
  href,
  accent,
}: {
  label: string;
  value: ReactNode;
  pill: string;
  icon: IconName;
  href: string;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`lift flex min-h-44 flex-col justify-between rounded-[1.75rem] p-5 ${
        accent
          ? 'bg-gradient-to-br from-forest-800 to-forest-950 text-white shadow-md'
          : 'bg-white shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between">
        <p className={`text-sm ${accent ? 'text-white/80' : 'text-slate-500'}`}>{label}</p>
        <span
          className={`grid h-9 w-9 place-items-center rounded-full ${
            accent ? 'bg-white/15 text-white' : 'bg-[#f1f3ef] text-forest-800'
          }`}
        >
          <Icon name={icon} size={16} />
        </span>
      </div>
      <p className={`text-4xl font-semibold tracking-tight ${accent ? 'text-white' : 'text-slate-900'}`}>{value}</p>
      <span
        className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-medium ${
          accent ? 'bg-white/15 text-white' : 'bg-gold-400/25 [color:#7a5a12]'
        }`}
      >
        {pill}
      </span>
    </Link>
  );
}

const hatch =
  'repeating-linear-gradient(135deg, #e0b04a 0 3px, rgba(224,176,74,0.45) 3px 6px)';

/** Stacked bars per day: orders (solid forest) under new accounts (hatched gold). */
export function ActivityChart({
  signups,
  orders,
}: {
  signups: { date: string; count: number }[];
  orders?: { date: string; count: number }[];
}) {
  const byDate = new Map(orders?.map((o) => [o.date, o.count]));
  const days = signups.map((s) => ({ date: s.date, signups: s.count, orders: byDate.get(s.date) ?? 0 }));
  const max = Math.max(4, ...days.map((d) => d.signups + d.orders));
  const top = Math.ceil(max / 4) * 4;
  const ticks = [4, 3, 2, 1, 0].map((i) => Math.round((top / 4) * i));

  return (
    <div className={`${card} flex flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Activity</h2>
          <p className="mt-0.5 text-sm text-slate-500">Orders and new accounts, last 7 days</p>
        </div>
      </div>
      <div className="mt-4 flex-1 rounded-2xl bg-[#f6f7f4] p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">Daily totals</p>
          <p className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-forest-900" /> Orders
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ background: hatch }} /> Accounts
            </span>
          </p>
        </div>
        <div className="flex h-44 gap-2" role="img" aria-label="Orders and new accounts per day">
          <div className="flex flex-col justify-between pb-6 text-[10px] text-slate-400">
            {ticks.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          <div className="relative flex flex-1 items-end gap-2.5">
            <div className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
              {ticks.map((t) => (
                <span key={t} className="border-t border-dashed border-slate-200" />
              ))}
            </div>
            {days.map((d, idx) => (
              <div key={d.date} className="relative flex h-full flex-1 flex-col justify-end gap-1">
                <div className="flex flex-1 flex-col justify-end pb-0">
                  <div
                    className="anim-bar w-full rounded-t-lg"
                    style={{ height: `${(d.signups / top) * 100}%`, background: hatch, minHeight: d.signups ? 4 : 0, '--i': idx } as React.CSSProperties}
                    title={`${d.signups} new accounts`}
                  />
                  <div
                    className="anim-bar w-full bg-forest-900 first:rounded-t-lg"
                    style={{ height: `${(d.orders / top) * 100}%`, minHeight: d.orders ? 4 : 0, '--i': idx } as React.CSSProperties}
                    title={`${d.orders} orders`}
                  />
                </div>
                <span className="h-5 text-center text-[10px] text-slate-500">
                  {new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** "Monthly limit"-style card: how much of the document backlog has been cleared. */
export function ReviewProgress({ done, total, pending }: { done: number; total: number; pending: number }) {
  const pct = total === 0 ? 100 : Math.round((done / total) * 100);
  return (
    <Link href="/documents?status=PENDING" className={`${card} lift block`}>
      <h2 className="text-lg font-semibold text-slate-900">Document review</h2>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-[repeating-linear-gradient(135deg,#e4e7e0_0_3px,#f1f3ef_3px_6px)]">
        <div className="anim-fill h-full rounded-full bg-forest-800" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>
          <span className="font-semibold text-slate-800">{done}</span> reviewed
        </span>
        <span>
          {pending} waiting · {total} total
        </span>
      </div>
    </Link>
  );
}

/** Two stacked "cards" (forest and gold) for the newest businesses, like the My Cards block. */
export function LatestBusinesses({ businesses }: { businesses: AdminBusinessRow[] }) {
  const shown = businesses.slice(0, 2);
  return (
    <div className={card}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-3 text-lg font-semibold text-slate-900">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#f1f3ef] text-forest-800">
            <Icon name="building" size={18} />
          </span>
          Newest businesses
        </h2>
        <Link href="/businesses" className="rounded-full bg-[#f1f3ef] px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-[#e6eae2]">
          See all
        </Link>
      </div>
      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">No businesses yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {shown.map((b, i) => (
            <Link
              key={b.id}
              href="/businesses"
              className={`lift flex aspect-[1.55] flex-col justify-between rounded-2xl p-4 ${
                i === 0
                  ? 'bg-gradient-to-br from-forest-800 to-forest-950 text-white'
                  : 'bg-gradient-to-br from-gold-400 to-[#c8962e] text-forest-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                  {titleCase(b.status)}
                </span>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/20 text-[10px] font-bold">
                  {initials(b.legalName)}
                </span>
              </div>
              <div>
                <p className="truncate text-sm font-semibold">{b.legalName}</p>
                <p className="text-[11px] opacity-75">
                  {[b.city, b.country].filter(Boolean).join(', ')} · {formatDate(b.createdAt)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Recent activities": the newest orders as a table with search and filter shortcuts. */
export function RecentOrders({ market }: { market?: AdminMarketplaceOverview }) {
  const rows = (market?.recentOrders ?? []).slice(0, 5);
  return (
    <div className={`${card} flex flex-col`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Recent activities</h2>
        <form action="/orders" className="flex items-center gap-2">
          <label className="flex h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-slate-400 focus-within:border-brand-500">
            <Icon name="search" size={15} />
            <input
              type="search"
              name="search"
              placeholder="Search"
              aria-label="Search orders"
              className="w-32 bg-transparent text-sm text-slate-800 outline-none sm:w-44"
            />
          </label>
          <Link href="/orders" className="flex h-10 items-center rounded-full border border-slate-200 px-4 text-sm text-slate-700 hover:bg-[#f6f7f4]">
            Filter
          </Link>
        </form>
      </div>
      <div className="mt-4 overflow-x-auto rounded-2xl bg-[#f6f7f4]">
        {rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-400">
            {market ? 'No orders yet. They appear here as buyers accept quotes.' : 'Trade data is not available for your role.'}
          </p>
        ) : (
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead>
              <tr className="text-xs text-slate-500">
                <th className="px-5 py-3.5 font-medium">Order ID</th>
                <th className="px-3 py-3.5 font-medium">Activity</th>
                <th className="px-3 py-3.5 font-medium">Value</th>
                <th className="px-3 py-3.5 font-medium">Status</th>
                <th className="px-3 py-3.5 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {rows.map((o, idx) => (
                <tr key={o.id} style={{ '--i': idx + 6 } as React.CSSProperties} className="anim-fade border-t border-slate-100">
                  <td className="px-5 py-3.5 font-medium text-slate-900">{o.reference}</td>
                  <td className="px-3 py-3.5">
                    <span className="font-medium text-slate-900">{o.product.name}</span>
                    <span className="block text-[11px] text-slate-500">
                      {o.buyer.name} → {o.supplier.name}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 font-medium text-slate-900">{formatUsd(o.totalPrice)}</td>
                  <td className="px-3 py-3.5">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="px-3 py-3.5 text-slate-600">{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
