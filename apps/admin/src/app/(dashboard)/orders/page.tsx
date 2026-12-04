import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import { OrderStatus } from '@makhzan/shared';
import type { Metadata } from 'next';
import { cancelOrderAction } from '@/actions/admin';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ActionForm } from '@/components/data/ActionForm';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, formatUsd } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Orders' };
const STATUSES = Object.values(OrderStatus);

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.orders({
      page: query.page,
      search: query.search,
      status: query.status as OrderStatus | undefined,
    }),
  );

  return (
    <>
      <PageHeader title="Orders" description="Accepted quotations and their shipments, across all buyers and suppliers." />
      <ListControls action="/orders" query={query} statuses={STATUSES} placeholder="Search reference, product or company" />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All orders">
          {result.data.items.length === 0 ? (
            <EmptyState>No orders match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Product</Th>
                  <Th>Buyer</Th>
                  <Th>Supplier</Th>
                  <Th>Value</Th>
                  <Th>Status</Th>
                  <Th>ETA</Th>
                  <Th>Intervene</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((o) => (
                  <tr key={o.id}>
                    <Td className="font-medium text-slate-900">{o.reference}</Td>
                    <Td>
                      {o.product.name}
                      <span className="block text-[11px] text-slate-400">{Number(o.quantity)} MT</span>
                    </Td>
                    <Td>{o.buyer.name}</Td>
                    <Td>{o.supplier.name}</Td>
                    <Td>{formatUsd(o.totalPrice)}</Td>
                    <Td>
                      <StatusBadge status={o.status} />
                    </Td>
                    <Td>{formatDate(o.eta)}</Td>
                    <Td>
                      {o.status === 'PREPARING' || o.status === 'IN_TRANSIT' ? (
                        <ActionForm
                          action={cancelOrderAction}
                          label="Cancel order"
                          variant="danger"
                          fields={{ id: o.id }}
                          reasonLabel="Reason (sent to both parties)"
                        />
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/orders" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
