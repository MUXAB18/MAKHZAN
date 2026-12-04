import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import { DocumentStatus } from '@makhzan/shared';
import type { Metadata } from 'next';
import { documentReviewAction } from '@/actions/admin';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ActionForm } from '@/components/data/ActionForm';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Documents' };
const STATUSES = Object.values(DocumentStatus);

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.documents({
      page: query.page,
      search: query.search,
      status: query.status as DocumentStatus | undefined,
    }),
  );

  return (
    <>
      <PageHeader title="Documents" description="Compliance documents uploaded by businesses." />
      <ListControls
        action="/documents"
        query={query}
        statuses={STATUSES}
        placeholder="Search file or company"
      />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All documents">
          {result.data.items.length === 0 ? (
            <EmptyState>No documents match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>File</Th>
                  <Th>Company</Th>
                  <Th>Type</Th>
                  <Th>Status</Th>
                  <Th>Expires</Th>
                  <Th>Uploaded</Th>
                  <Th>Review</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((d) => (
                  <tr key={d.id}>
                    <Td className="font-medium text-slate-900">{d.fileName}</Td>
                    <Td>{d.businessName}</Td>
                    <Td>{titleCase(d.type)}</Td>
                    <Td>
                      <StatusBadge status={d.status} />
                    </Td>
                    <Td>{formatDate(d.expiresAt)}</Td>
                    <Td>{formatDate(d.createdAt)}</Td>
                    <Td>
                      {d.status === 'PENDING' ? (
                        <div className="flex flex-wrap gap-2">
                          <ActionForm
                            action={documentReviewAction}
                            label="Approve"
                            variant="primary"
                            fields={{ id: d.id, op: 'approve' }}
                          />
                          <ActionForm
                            action={documentReviewAction}
                            label="Reject"
                            variant="danger"
                            fields={{ id: d.id, op: 'reject' }}
                            reasonLabel="Reason for rejecting"
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/documents" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
