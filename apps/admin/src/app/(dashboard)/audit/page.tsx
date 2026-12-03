import { EmptyState, Panel, Table, Td, Th } from '@makhzan/ui';
import type { Metadata } from 'next';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams);
  const result = await load(async () =>
    (await getApi()).admin.auditLogs({ page: query.page, search: query.search }),
  );

  return (
    <>
      <PageHeader title="Audit log" description="Important operations, newest first." />
      <ListControls action="/audit" query={query} placeholder="Search action, entity or actor" />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="Activity">
          {result.data.items.length === 0 ? (
            <EmptyState>No activity recorded.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>Actor</Th>
                  <Th>Action</Th>
                  <Th>Entity</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((a) => (
                  <tr key={a.id}>
                    <Td className="whitespace-nowrap">{formatDateTime(a.createdAt)}</Td>
                    <Td>{a.actorEmail ?? 'System'}</Td>
                    <Td className="font-medium text-slate-900">{a.action}</Td>
                    <Td>{a.entityType}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/audit" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
