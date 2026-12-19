'use client';
import {useEffect, useState} from 'react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {nf, PickWarehouse, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {Chips, dayText, ListState, RefillCard, RefillHeader, RefillTabs, RTable, RTd, SearchBox, SmallBtn, Tag, useDebounced} from '@/components/refill/RefillKit';
import {Pager, PermissionDenied} from '@/components/ui/ApiStates';
import {ASN_TABS, asnTone, dateTime, gateAsnRepository as gate, NOT_SENT, type AsnTab, type PurchaseOrder} from '@/repositories/gate-asn.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const TABS = ASN_TABS.map(t => ({key: t.value, label: t.label}));

/** Vendor ASNs of the warehouse (gate/asns). */
function AsnCard({warehouseId}: {warehouseId: string}) {
  const [tab, setTab] = useState<AsnTab>('ALL');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  useEffect(() => setPage(1), [tab, q, warehouseId]);
  const list = useLoad(signal => gate.list({warehouseId, tab, q, page, limit}, {signal}), [warehouseId, tab, q, page, limit]);
  const rows = list.data?.items ?? [];
  return (
    <RefillCard title="Shipping notices (ASN)" action={<SmallBtn arrow href="/gate/asn">Open gate ASN</SmallBtn>}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Chips tabs={TABS} value={tab} onChange={setTab} label="ASN status" />
        <SearchBox value={text} onChange={setText} placeholder="ASN, request or vendor" maxLength={60} />
      </div>
      <ListState res={list} rows={rows.length} empty={q || tab !== 'ALL' ? {title: 'No matching ASN', body: 'Change the search or the status.'} : {title: 'No shipping notice yet', body: 'When a vendor sends an ASN for this warehouse, it appears here.'}}>
        <RTable head={['ASN / PO', 'Vendor / Product', 'Quantity', 'Arrival', 'Dock', 'Vehicle', 'Status', 'Action']} minW={980}>
          {rows.map(a => {
            const first = a.lines[0];
            const product = first ? `${first.name ?? first.sku ?? '—'}${a.lines.length > 1 ? ` +${a.lines.length - 1} more` : ''}` : '—';
            return (
              <tr key={a.id} className="transition hover:bg-muted/40">
                <RTd>
                  <p className="max-w-[150px] truncate font-semibold" title={a.asnRef}>
                    {a.asnRef}
                  </p>
                  <p className="text-[0.72rem] whitespace-nowrap text-ink-3">{a.poRef ?? 'No PO linked'}</p>
                </RTd>
                <RTd>
                  <p className="max-w-[200px] truncate" title={a.vendor.name ?? undefined}>
                    {a.vendor.name ?? '—'}
                  </p>
                  <p className="max-w-[200px] truncate text-[0.72rem] text-ink-3" title={product}>
                    {product}
                  </p>
                </RTd>
                <RTd className="whitespace-nowrap tabular-nums">{a.expectedUnitsLabel || nf(a.expectedUnits)}</RTd>
                <RTd className="whitespace-nowrap">{dateTime(a.etaAt)}</RTd>
                <RTd className="whitespace-nowrap">
                  {a.dock.code ?? '—'}
                  {a.dock.slot ? <p className="text-[0.72rem] text-ink-3">{a.dock.slot}</p> : null}
                </RTd>
                <RTd className="whitespace-nowrap">{a.vehicleDisplay ?? '—'}</RTd>
                <RTd>
                  <Tag tone={asnTone(a)}>{a.statusLabel}</Tag>
                </RTd>
                <RTd>
                  <SmallBtn arrow href="/gate/asn">
                    Verify
                  </SmallBtn>
                </RTd>
              </tr>
            );
          })}
        </RTable>
      </ListState>
      {list.data && list.status !== 'error' && rows.length ? <Pager meta={list.data.meta} page={page} limit={limit} rowsShown={rows.length} loading={list.status === 'loading'} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
    </RefillCard>
  );
}

/** Open POs of the warehouse (gate/purchase-orders): what is still to arrive; remind the vendor for an ASN. */
function OpenPoCard({warehouseId}: {warehouseId: string}) {
  const operate = useCan()('gate.operate');
  const w = useWrite();
  const [sending, setSending] = useState('');
  const list = useLoad(signal => gate.purchaseOrders({warehouseId, limit: 50}, {signal}), [warehouseId]);
  const rows = list.data ?? [];
  const sum = (p: PurchaseOrder, k: 'approvedQty' | 'receivedQty' | 'openOnGate') => p.lines.reduce((s, l) => s + l[k], 0);
  const remind = async (p: PurchaseOrder) => {
    setSending(p.id);
    await w.run(key => gate.remindPurchaseOrder({warehouseId, restockRequestId: p.id}, key), {
      success: NOT_SENT,
      // 409 REMINDER_TOO_SOON: at most one reminder per PO every 30 minutes.
      onError: e => {
        if (!isApiError(e) || e.status !== 409) return false;
        toast.error('Reminder not recorded', e.message);
        return true;
      },
    });
    setSending('');
  };
  return (
    <RefillCard title="Open purchase orders" action={<SmallBtn arrow href="/in-stock/restock/po">PO tracking</SmallBtn>}>
      <ListState res={list} rows={rows.length} empty={{title: 'No open purchase order', body: 'Approved orders still waiting for goods appear here.'}}>
        <RTable head={['PO / request', 'Vendor', 'Products', 'Ordered', 'On the way', 'Received', 'Still to send', 'Required by', ...(operate ? ['Action'] : [])]} minW={980}>
          {rows.map(p => (
            <tr key={p.id} className="transition hover:bg-muted/40">
              <RTd>
                <p className="font-semibold whitespace-nowrap">{p.poNo ?? '—'}</p>
                <p className="text-[0.72rem] whitespace-nowrap text-ink-3">{p.requestNo}</p>
              </RTd>
              <RTd>
                <p className="max-w-[190px] truncate" title={p.vendor?.name ?? undefined}>
                  {p.vendor?.name ?? '—'}
                </p>
              </RTd>
              <RTd className="tabular-nums">{nf(p.lines.length)}</RTd>
              <RTd className="tabular-nums">{nf(sum(p, 'approvedQty'))}</RTd>
              <RTd className="tabular-nums">{nf(sum(p, 'openOnGate'))}</RTd>
              <RTd className="tabular-nums">{nf(sum(p, 'receivedQty'))}</RTd>
              <RTd className="font-semibold tabular-nums">{nf(p.remainingQty)}</RTd>
              <RTd className="whitespace-nowrap">{dayText(p.requiredBy)}</RTd>
              {operate ? (
                <RTd>
                  <SmallBtn disabled={w.busy} onClick={() => void remind(p)}>
                    {sending === p.id ? 'Recording…' : 'Remind for ASN'}
                  </SmallBtn>
                </RTd>
              ) : null}
            </tr>
          ))}
        </RTable>
      </ListState>
    </RefillCard>
  );
}

/** W4.12 Expected PO Deliveries: vendor ASNs and the open purchase orders behind them. Gate reads need `gate.view`. */
export default function ExpectedPoDeliveriesPage() {
  const {warehouseId} = useDashScope();
  const allowed = useCan()('gate.view');
  return (
    <div className="rise space-y-5">
      <RefillHeader title="Expected PO Deliveries" subtitle="Vendor shipping notices and open purchase orders due at this warehouse." />
      <RefillTabs />
      {!warehouseId ? (
        <PickWarehouse what="Expected deliveries" />
      ) : !allowed ? (
        <PermissionDenied message="Expected deliveries need the gate view permission in this warehouse. PO Tracking still shows every purchase order." />
      ) : (
        <>
          <AsnCard warehouseId={warehouseId} />
          <OpenPoCard warehouseId={warehouseId} />
        </>
      )}
    </div>
  );
}
