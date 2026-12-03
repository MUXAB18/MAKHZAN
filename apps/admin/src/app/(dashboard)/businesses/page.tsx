import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import { BusinessStatus } from '@makhzan/shared';
import type { Metadata } from 'next';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Businesses' };
const STATUSES = Object.values(BusinessStatus);

export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.businesses({
      page: query.page,
      search: query.search,
      status: query.status as BusinessStatus | undefined,
    }),
  );

  return (
    <>
      <PageHeader
        title="Businesses"
        description="Buyers and suppliers registered on the platform."
      />
      <ListControls
        action="/businesses"
        query={query}
        statuses={STATUSES}
        placeholder="Search company name"
      />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All businesses">
          {result.data.items.length === 0 ? (
            <EmptyState>No businesses match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Company</Th>
                  <Th>Type</Th>
                  <Th>Location</Th>
                  <Th>Members</Th>
                  <Th>Status</Th>
                  <Th>Registered</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((b) => (
                  <tr key={b.id}>
                    <Td className="font-medium text-slate-900">
                      {b.legalName}
                      {b.tradeName ? (
                        <span className="block text-[11px] font-normal text-slate-400">
                          {b.tradeName}
                        </span>
                      ) : null}
                    </Td>
                    <Td>{b.kinds.map(titleCase).join(' & ') || '—'}</Td>
                    <Td>{[b.city, b.country].filter(Boolean).join(', ')}</Td>
                    <Td>{b.memberCount}</Td>
                    <Td>
                      <StatusBadge status={b.status} />
                    </Td>
                    <Td>{formatDate(b.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/businesses" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
