import { Panel, StatusBadge, Table, Td, Th, EmptyState } from '@makhzan/ui';
import { UserStatus } from '@makhzan/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Users' };
const STATUSES = Object.values(UserStatus);

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.users({
      page: query.page,
      search: query.search,
      status: query.status as UserStatus | undefined,
    }),
  );

  return (
    <>
      <PageHeader title="Users" description="Every account on the platform." />
      <ListControls
        action="/users"
        query={query}
        statuses={STATUSES}
        placeholder="Search name or email"
      />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All users">
          {result.data.items.length === 0 ? (
            <EmptyState>No users match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Name</Th>
                  <Th>Email</Th>
                  <Th>Roles</Th>
                  <Th>Status</Th>
                  <Th>Last sign-in</Th>
                  <Th>Joined</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((u) => (
                  <tr key={u.id}>
                    <Td className="font-medium text-slate-900">
                      <Link href={`/users/${u.id}`} className="hover:text-forest-700 hover:underline">
                        {u.fullName}
                      </Link>
                    </Td>
                    <Td>{u.email}</Td>
                    <Td>{u.roles.map(titleCase).join(', ') || '—'}</Td>
                    <Td>
                      <StatusBadge status={u.status} />
                    </Td>
                    <Td>{formatDate(u.lastLoginAt)}</Td>
                    <Td>{formatDate(u.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/users" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
