'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {useLoad} from '@/api/useOp';
import {PickWarehouse, useDashScope} from '@/components/dashboard/useDash';
import {ListState, plainBtn, RefillCard, RefillForm, RefillHeader, RefillRowsTable, RefillTabs, REQUEST_KEY, SearchBox, SmallBtn, useDebounced, type FormProduct} from '@/components/refill/RefillKit';
import {PageNav} from '@/components/stock/PageNav';
import {ApiErrorState, EmptyState, PageSkeleton, PermissionDenied, Skeleton} from '@/components/ui/ApiStates';
import {refillRepository as repo} from '@/repositories/refill.repository';
import {resolveVariant} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Low-stock products of the chosen warehouse; "Add" puts one on the request. */
function Recommendations({warehouseId, onAdd}: {warehouseId: string; onAdd: (p: FormProduct) => void}) {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  useEffect(() => setPage(1), [q, warehouseId]);
  const list = useLoad(signal => repo.plan({warehouseId, q}, page, limit, {signal}), [warehouseId, q, page, limit]);
  const rows = list.data?.items ?? [];
  return (
    <RefillCard title="Low-stock refill recommendations" action={<SearchBox value={text} onChange={setText} placeholder="Search product or SKU" />}>
      <ListState res={list} rows={rows.length} empty={{title: 'No recommendation', body: 'Nothing here is under its target level. Use the product search in the form to order anything else.'}}>
        <RefillRowsTable rows={rows} action={r => <SmallBtn onClick={() => onAdd({variantId: r.product.variantId, sku: r.product.sku, name: r.product.name})}>Add to request</SmallBtn>} />
      </ListState>
      {list.data && list.status !== 'error' ? <PageNav meta={list.data.meta} page={page} limit={limit} rows={rows.length} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
    </RefillCard>
  );
}

/**
 * W4.08 Create Refill Request. `?edit=` opens a draft; `?variantIds=` (or variantId / sku) + `vendorId` +
 * `warehouseId` prefill a new one.
 */
function CreateRefillRequest() {
  const router = useRouter();
  const sp = useSearchParams();
  const scope = useDashScope();
  const allowed = useCan()(REQUEST_KEY);
  const [add, setAdd] = useState<FormProduct | null>(null);
  const editId = sp.get('edit') ?? '';
  const asked = sp.get('variantIds') ?? sp.get('variantId') ?? '';
  const sku = sp.get('sku') ?? '';
  const vendorId = sp.get('vendorId') ?? '';

  // Everything the link names. A vendor or SKU that cannot be found leaves the field empty, it does not block the form.
  const ctx = useLoad(
    async signal => {
      if (editId) return {edit: await repo.request(editId, {signal}), products: [], vendor: null};
      const ids = [...new Set(asked.split(',').filter(v => UUID.test(v)))].slice(0, 100);
      if (!ids.length && sku) {
        const id = await resolveVariant(sku, {signal}).catch(() => null);
        if (id) ids.push(id);
      }
      const vendor = UUID.test(vendorId) ? await repo.vendor(vendorId, {signal}).catch(() => null) : null;
      return {edit: null, products: ids.map(variantId => ({variantId})), vendor};
    },
    [editId, asked, sku, vendorId],
  );
  const d = ctx.data;
  const edit = d?.edit ?? null;
  const linked = sp.get('warehouseId') ?? '';
  const warehouseId = edit?.destination.id ?? (UUID.test(linked) ? linked : scope.warehouseId);
  const done = (r: {id: string}) => router.push(`/in-stock/restock/requests?id=${r.id}`);

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title={editId ? 'Edit Refill Request' : 'Create Refill Request'}
        subtitle="Saved as a draft, then sent for approval. An approved request becomes the vendor’s purchase order."
        actions={
          <Link href="/transfer/create" className={plainBtn}>
            Transfer from a warehouse
          </Link>
        }
      />
      <RefillTabs />
      {ctx.status === 'error' ? (
        <ApiErrorState error={ctx.error} onRetry={ctx.retry} title="Couldn’t load this request" />
      ) : !d || ctx.status === 'loading' ? (
        <Skeleton className="h-96 w-full" />
      ) : edit && (edit.status !== 'DRAFT' || edit.type !== 'PROCUREMENT') ? (
        <RefillCard>
          <EmptyState title={`${edit.requestNo} cannot be edited here`} body={edit.type === 'TRANSFER' ? 'It is a warehouse transfer. Edit it under Warehouse Transfers.' : `It is ${edit.statusLabel.toLowerCase()}. Only a draft can be edited.`} />
          <div className="flex justify-center">
            <SmallBtn href={edit.type === 'TRANSFER' ? `/transfer/create?edit=${edit.id}` : `/in-stock/restock/requests?id=${edit.id}`}>Open {edit.requestNo}</SmallBtn>
          </div>
        </RefillCard>
      ) : !warehouseId ? (
        <PickWarehouse what="A refill request" />
      ) : !allowed ? (
        <PermissionDenied message="Raising a refill request needs the restock-request permission in this warehouse." />
      ) : (
        <>
          <RefillCard title={edit ? `${edit.requestNo} · Draft` : 'Refill request'}>
            <RefillForm
              key={`${warehouseId}:${edit ? `${edit.id}:${edit.version}` : `${asked}:${sku}:${vendorId}`}`}
              warehouseId={warehouseId}
              products={d.products}
              vendor={d.vendor}
              edit={edit ?? undefined}
              add={add}
              onDone={done}
              onStale={ctx.retry}
            />
          </RefillCard>
          <Recommendations warehouseId={warehouseId} onAdd={setAdd} />
        </>
      )}
    </div>
  );
}

export default function CreateRefillRequestPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CreateRefillRequest />
    </Suspense>
  );
}
