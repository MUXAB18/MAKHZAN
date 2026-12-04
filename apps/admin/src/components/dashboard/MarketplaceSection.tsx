import { EmptyState, StatusBadge } from '@makhzan/ui';
import type { AdminMarketplaceOverview } from '@makhzan/shared';
import Link from 'next/link';
import { formatUsd } from '@/lib/format';
import { SectionTitle } from './PageHeader';

const link = 'text-sm font-medium text-forest-700 hover:underline';

function Stat({ label, value, hint, href }: { label: string; value: string | number; hint?: string; href: string }) {
  return (
    <Link href={href} className="rounded-3xl bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </Link>
  );
}

/** Trade activity across both apps: what buyers asked for, what suppliers shipped. */
export function MarketplaceSection({ data }: { data: AdminMarketplaceOverview }) {
  const q = data.quotations;
  const o = data.orders;
  const days = data.ordersPerDay;
  const max = Math.max(1, ...days.map((d) => d.count));

  return (
    <section className="flex flex-col gap-6">
      <SectionTitle title="Marketplace">
        <Link href="/orders" className={link}>
          All orders
        </Link>
      </SectionTitle>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Live products"
          value={data.products.active}
          hint={`${data.products.total} listed in total`}
          href="/products"
        />
        <Stat
          label="Awaiting a quote"
          value={q.byStatus.REQUESTED}
          hint={`${q.byStatus.QUOTED} offers open · ${q.byStatus.ACCEPTED} accepted`}
          href="/quotations?status=REQUESTED"
        />
        <Stat
          label="Orders in motion"
          value={o.byStatus.PREPARING + o.byStatus.IN_TRANSIT}
          hint={`${o.byStatus.DELIVERED} delivered · ${o.byStatus.CANCELLED} cancelled`}
          href="/orders"
        />
        <Stat
          label="Order value"
          value={formatUsd(data.orderValue)}
          hint={`${formatUsd(data.deliveredValue)} delivered`}
          href="/orders"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="mb-4 text-sm font-semibold text-slate-900">Orders per day · last 7 days</p>
          <div className="flex h-36 items-end gap-3" role="img" aria-label="Orders created per day">
            {days.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-xs text-slate-500">{d.count}</span>
                <div
                  className="w-full rounded-t-xl bg-forest-800"
                  style={{ height: `${Math.max(4, (d.count / max) * 100)}%`, opacity: d.count ? 1 : 0.15 }}
                />
                <span className="text-[10px] text-slate-400">
                  {new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-900">Top suppliers</p>
          {data.topSuppliers.length === 0 ? (
            <EmptyState>No orders yet.</EmptyState>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.topSuppliers.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-900">{s.name}</span>
                  <span className="text-slate-500">
                    {s.orders} {s.orders === 1 ? 'order' : 'orders'} · {formatUsd(s.value)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-3xl bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-900">Latest orders</p>
        {data.recentOrders.length === 0 ? (
          <EmptyState>No orders yet.</EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.recentOrders.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span>
                  <span className="font-medium text-slate-900">{r.reference}</span>{' '}
                  <span className="text-slate-500">
                    {r.product.name} · {r.buyer.name} → {r.supplier.name}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-medium text-slate-900">{formatUsd(r.totalPrice)}</span>
                  <StatusBadge status={r.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
