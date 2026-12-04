import { EmptyState, Panel, StatusBadge, Table, Td, Th } from '@makhzan/ui';
import type { Metadata } from 'next';
import { productStatusAction } from '@/actions/admin';
import { ErrorNote, PageHeader } from '@/components/dashboard';
import { ActionForm } from '@/components/data/ActionForm';
import { ListControls, Pager } from '@/components/data/ListControls';
import { getApi } from '@/lib/api';
import { formatDate, formatUsd, titleCase } from '@/lib/format';
import { load, parseListQuery } from '@/lib/list';

export const metadata: Metadata = { title: 'Products' };
const STATUSES = ['ACTIVE', 'HIDDEN'] as const;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseListQuery(await searchParams, STATUSES);
  const result = await load(async () =>
    (await getApi()).admin.products({
      page: query.page,
      search: query.search,
      ...(query.status ? { isActive: query.status === 'ACTIVE' } : {}),
    }),
  );

  return (
    <>
      <PageHeader title="Products" description="Every listing suppliers have published. Hide anything that breaks the rules." />
      <ListControls action="/products" query={query} statuses={STATUSES} placeholder="Search product or supplier" />
      {result.error !== undefined ? (
        <ErrorNote message={result.error} />
      ) : (
        <Panel title="All listings">
          {result.data.items.length === 0 ? (
            <EmptyState>No products match.</EmptyState>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Supplier</Th>
                  <Th>Category</Th>
                  <Th>Price / MT</Th>
                  <Th>MOQ</Th>
                  <Th>Status</Th>
                  <Th>Listed</Th>
                  <Th>Moderation</Th>
                </tr>
              </thead>
              <tbody>
                {result.data.items.map((p) => (
                  <tr key={p.id}>
                    <Td className="font-medium text-slate-900">{p.name}</Td>
                    <Td>{p.supplier.name}</Td>
                    <Td>{titleCase(p.category)}</Td>
                    <Td>
                      {formatUsd(p.priceFrom)}–{formatUsd(p.priceTo)}
                    </Td>
                    <Td>{Number(p.moq)} MT</Td>
                    <Td>
                      <StatusBadge status={p.isActive ? 'ACTIVE' : 'DISABLED'} />
                    </Td>
                    <Td>{formatDate(p.createdAt)}</Td>
                    <Td>
                      {p.isActive ? (
                        <ActionForm
                          action={productStatusAction}
                          label="Hide"
                          variant="danger"
                          fields={{ id: p.id, isActive: 'false' }}
                          reasonLabel="Reason for hiding"
                        />
                      ) : (
                        <ActionForm
                          action={productStatusAction}
                          label="Restore"
                          variant="primary"
                          fields={{ id: p.id, isActive: 'true' }}
                        />
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager path="/products" query={query} meta={result.data.meta} />
        </Panel>
      )}
    </>
  );
}
