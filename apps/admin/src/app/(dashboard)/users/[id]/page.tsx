import { Panel, StatusBadge } from '@makhzan/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { setUserRoleAction, setUserStatusAction } from '@/actions/admin';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ActionForm } from '@/components/data/ActionForm';
import { getApi } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { load } from '@/lib/list';

export const metadata: Metadata = { title: 'User' };

const ROLES = ['ADMIN', 'SUPPORT', 'QUALITY_INSPECTOR', 'WAREHOUSE_MANAGER', 'BUYER', 'SUPPLIER'] as const;

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-3 text-sm last:border-0">
    <dt className="text-slate-500">{k}</dt>
    <dd className="text-right font-medium text-slate-900">{children}</dd>
  </div>
);

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await load(async () => (await getApi()).admin.user(id));
  if (result.error !== undefined) {
    if (/not found/i.test(result.error)) notFound();
    return (
      <>
        <PageHeader title="User" />
        <ErrorNote message={result.error} />
      </>
    );
  }
  const u = result.data;
  const active = u.status === 'ACTIVE';

  return (
    <>
      <PageHeader
        title={u.fullName}
        description={u.email}
        actions={
          <Link href="/users" className="text-sm font-medium text-forest-700 hover:underline">
            All users
          </Link>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Account">
          <dl>
            <Row k="Status">
              <StatusBadge status={u.status} />
            </Row>
            <Row k="Phone">{u.phone ?? '—'}</Row>
            <Row k="Email verified">{u.emailVerifiedAt ? formatDate(u.emailVerifiedAt) : 'Not yet'}</Row>
            <Row k="Active sessions">{u.activeSessions}</Row>
            <Row k="Last sign-in">{formatDate(u.lastLoginAt)}</Row>
            <Row k="Joined">{formatDate(u.createdAt)}</Row>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {active ? (
              <ActionForm
                action={setUserStatusAction}
                label="Suspend account"
                variant="danger"
                fields={{ id: u.id, status: 'SUSPENDED' }}
                reasonLabel="Reason for suspending"
              />
            ) : (
              <ActionForm
                action={setUserStatusAction}
                label="Reactivate account"
                variant="primary"
                fields={{ id: u.id, status: 'ACTIVE' }}
              />
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Suspending signs the person out everywhere immediately. Every change is written to the audit log.
          </p>
        </Panel>

        <Panel title="Roles">
          <ul className="flex flex-col gap-2">
            {ROLES.map((role) => {
              const has = u.roles.includes(role);
              return (
                <li key={role} className="flex items-center justify-between gap-3 text-sm">
                  <span className={has ? 'font-medium text-slate-900' : 'text-slate-500'}>{titleCase(role)}</span>
                  <ActionForm
                    action={setUserRoleAction}
                    label={has ? 'Revoke' : 'Grant'}
                    variant={has ? 'ghost' : 'secondary'}
                    fields={{ id: u.id, role, action: has ? 'revoke' : 'grant' }}
                  />
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Staff roles sign in to this console; customer roles use the mobile apps. The last administrator
            can’t be removed.
          </p>
        </Panel>

        <Panel title="Businesses" className="lg:col-span-2">
          {u.businesses.length === 0 ? (
            <p className="text-sm text-slate-500">Not a member of any business.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {u.businesses.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-medium text-slate-900">{b.name}</span>
                  <span className="flex items-center gap-3">
                    <span className="text-slate-500">{titleCase(b.role)}</span>
                    <StatusBadge status={b.status} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
