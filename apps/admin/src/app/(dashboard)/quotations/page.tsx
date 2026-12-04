import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import { QuotationStatus } from '@makhzan/shared';
import type { Metadata } from 'next';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, formatUsd } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Quotations' };
const STATUSES = Object.values(QuotationStatus);

export default async function QuotationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.quotations({
      page: query.page,
      search: query.search,
      status: query.status as QuotationStatus | undefined,
    }),
  );

  return (
    <>
      <PageHeader title="Quotations" description="Every request buyers have sent and how suppliers answered." />
      <ListControls action="/quotations" query={query} statuses={STATUSES} placeholder="Search product, buyer or supplier" />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All quotations">
          {result.data.items.length === 0 ? (
            <EmptyState>No quotations match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Buyer</Th>
                  <Th>Supplier</Th>
                  <Th>Qty</Th>
                  <Th>Terms</Th>
                  <Th>Offer</Th>
                  <Th>Status</Th>
                  <Th>Requested</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((q) => (
                  <tr key={q.id}>
                    <Td className="font-medium text-slate-900">{q.product.name}</Td>
                    <Td>{q.buyer.name}</Td>
                    <Td>{q.supplier.name}</Td>
                    <Td>{Number(q.quantity)} MT</Td>
                    <Td>
                      {q.incoterm} {q.destinationPort}
                    </Td>
                    <Td>{q.totalPrice ? formatUsd(q.totalPrice) : '—'}</Td>
                    <Td>
                      <StatusBadge status={q.status} />
                    </Td>
                    <Td>{formatDate(q.createdAt)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/quotations" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
