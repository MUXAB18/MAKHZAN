import type { AdminMarketplaceOverview, AdminOverview } from '@makhzan/shared';
import {
  ActivityChart,
  ErrorNote,
  LatestBusinesses,
  PlatformCard,
  RecentOrders,
  ReviewProgress,
  StatTile,
} from '@/components/dashboard';
import { getApi } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { load } from '@/lib/list';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export default async function OverviewPage() {
  const api = await getApi();
  const [user, result, market] = await Promise.all([
    requireUser(),
    load(async () => api.admin.overview()),
    // Trade data needs its own permission: the rest of the dashboard still works without it.
    load(async () => api.admin.marketplaceOverview()),
  ]);

  return (
    <>
      <div className="anim-in mb-5">
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
          {greeting()}, {user.fullName.split(' ')[0]}
        </h1>
        <p className="mt-1.5 text-sm text-slate-500">
          Stay on top of verifications, trade and accounts across the buyer and supplier apps.
        </p>
      </div>
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Overview data={result.data} market={market.data} />
      )}
    </>
  );
}

function Overview({ data, market }: { data: AdminOverview; market?: AdminMarketplaceOverview }) {
  const { users, documents } = data;
  const pending = documents.byStatus.PENDING;
  const activePct = users.total === 0 ? 0 : Math.round((users.byStatus.ACTIVE / users.total) * 100);
  const weekSignups = data.signups.reduce((s, d) => s + d.count, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <div style={{ '--i': 1 } as React.CSSProperties} className="anim-in lg:col-span-4">
        <PlatformCard data={data} market={market} />
      </div>

      <div style={{ '--i': 2 } as React.CSSProperties} className="anim-in grid grid-cols-2 gap-4 lg:col-span-4">
        <StatTile
          accent
          label="Orders in motion"
          icon="truck"
          value={market ? market.orders.byStatus.PREPARING + market.orders.byStatus.IN_TRANSIT : '—'}
          pill={market ? `${market.orders.byStatus.DELIVERED} delivered` : 'No access'}
          href="/orders"
        />
        <StatTile
          label="Awaiting a quote"
          icon="analytics"
          value={market ? market.quotations.byStatus.REQUESTED : '—'}
          pill={market ? `${market.quotations.byStatus.QUOTED} offers open` : 'No access'}
          href="/quotations?status=REQUESTED"
        />
        <StatTile
          label="Live products"
          icon="inventory"
          value={market ? market.products.active : '—'}
          pill={market ? `${market.products.total} listed` : 'No access'}
          href="/products"
        />
        <StatTile
          label="Active accounts"
          icon="users"
          value={`${activePct}%`}
          pill={`${weekSignups} joined this week`}
          href="/users"
        />
      </div>

      <div style={{ '--i': 3 } as React.CSSProperties} className="anim-in lg:col-span-4">
        <ActivityChart signups={data.signups} orders={market?.ordersPerDay} />
      </div>

      <div style={{ '--i': 4 } as React.CSSProperties} className="anim-in flex flex-col gap-4 lg:col-span-4">
        <ReviewProgress done={documents.total - pending} total={documents.total} pending={pending} />
        <LatestBusinesses businesses={data.recentBusinesses} />
      </div>
      <div style={{ '--i': 5 } as React.CSSProperties} className="anim-in lg:col-span-8">
        <RecentOrders market={market} />
      </div>
    </div>
  );
}
