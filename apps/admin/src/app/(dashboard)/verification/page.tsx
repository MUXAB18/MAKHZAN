import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import type { Metadata } from 'next';
import { businessReviewAction } from '@/actions/admin';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ActionForm } from '@/components/data/ActionForm';
import { Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, titleCase } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Verification' };

export default async function VerificationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams);
  const result = await load(async () => (await getApi()).verification.queue({ page: query.page }));

  return (
    <>
      <PageHeader
        title="Verification queue"
        description="Businesses waiting for review. Only verified suppliers can list products."
      />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="Waiting for review">
          {result.data.items.length === 0 ? (
            <EmptyState>Nothing is waiting. Nice work.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Company</Th>
                  <Th>Type</Th>
                  <Th>Country</Th>
                  <Th>Documents</Th>
                  <Th>Status</Th>
                  <Th>Submitted</Th>
                  <Th>Decision</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((b) => (
                  <tr key={b.id}>
                    <Td className="font-medium text-slate-900">{b.legalName}</Td>
                    <Td>{titleCase(b.businessType)}</Td>
                    <Td>{b.country}</Td>
                    <Td>
                      {b.documentCount}
                      {b.pendingDocumentCount > 0 ? (
                        <span className="ml-1 text-xs text-warning-700">({b.pendingDocumentCount} pending)</span>
                      ) : null}
                    </Td>
                    <Td>
                      <StatusBadge status={b.verificationStatus} />
                    </Td>
                    <Td>{formatDate(b.submittedAt)}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-2">
                        {b.verificationStatus === 'PENDING_REVIEW' ? (
                          <ActionForm
                            action={businessReviewAction}
                            label="Start review"
                            fields={{ id: b.id, op: 'start' }}
                          />
                        ) : null}
                        <ActionForm
                          action={businessReviewAction}
                          label="Approve"
                          variant="primary"
                          fields={{ id: b.id, op: 'approve' }}
                        />
                        <ActionForm
                          action={businessReviewAction}
                          label="Reject"
                          variant="danger"
                          fields={{ id: b.id, op: 'reject' }}
                          reasonLabel="Reason for rejecting"
                        />
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/verification" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
