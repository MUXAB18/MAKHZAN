import { StatCard } from '@makhzan/ui';
import { BusinessStatus, DocumentStatus, UserStatus, type AdminOverview } from '@makhzan/shared';
import Link from 'next/link';
import {
  DocumentsAwaitingReview,
  ErrorNote,
  LatestUsers,
  PageHeader,
  RecentBusinesses,
  SignupsChart,
  StatusGauge,
} from '@/components/dashboard';
import { getApi } from '@/lib/api';
import { load } from '@/lib/list';

const link = (href: string) =>
  function CardLink({ className, children }: { className: string; children: React.ReactNode }) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  };

export default async function OverviewPage() {
  const result = await load(async () => (await getApi()).admin.overview());

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Every user, business and document on the platform."
      />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Overview data={result.data} />
      )}
    </>
  );
}

function Overview({ data }: { data: AdminOverview }) {
  const { users, businesses, documents } = data;
  const pendingBusinesses = businesses.byStatus[BusinessStatus.PENDING_REVIEW];

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          primary
          label="Users"
          value={users.total}
          hint={`${users.byStatus[UserStatus.ACTIVE]} active`}
          as={link('/users')}
        />
        <StatCard
          label="Businesses"
          value={businesses.total}
          hint={`${pendingBusinesses} awaiting verification`}
          as={link('/businesses')}
        />
        <StatCard
          label="Documents"
          value={documents.total}
          hint={`${documents.byStatus[DocumentStatus.APPROVED]} approved`}
          as={link('/documents')}
        />
        <StatCard
          label="Pending review"
          value={documents.byStatus[DocumentStatus.PENDING]}
          hint="Documents to approve or reject"
          as={link('/documents?status=PENDING')}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:col-span-8">
          <SignupsChart signups={data.signups} />
          <DocumentsAwaitingReview documents={data.pendingDocuments} />
          <RecentBusinesses businesses={data.recentBusinesses} />
          <StatusGauge
            title="Account status"
            centerLabel={`${users.total === 0 ? 0 : Math.round((users.byStatus[UserStatus.ACTIVE] / users.total) * 100)}%`}
            caption="of users active"
            segments={[
              { label: 'Active', value: users.byStatus[UserStatus.ACTIVE], color: '#0a3d1c' },
              {
                label: 'Unverified',
                value: users.byStatus[UserStatus.PENDING_VERIFICATION],
                color: '#8cc63f',
              },
              {
                label: 'Suspended / disabled',
                value: users.byStatus[UserStatus.SUSPENDED] + users.byStatus[UserStatus.DISABLED],
                color: '#e8a317',
              },
            ]}
          />
        </div>
        <div className="xl:col-span-4">
          <LatestUsers users={data.recentUsers} />
        </div>
      </div>
    </>
  );
}
