'use client';
import {Suspense, useState} from 'react';
import {PackageCheck, Plus, Trash2} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {CaseSummary, Empty, FieldErrors, inputCls, ListState, Note, RETURNS_FLOW, returnsHref, RK, StatusTag, Tabs, useReturns, useRtScope, useSelected, WithReturn} from '@/components/returns/ReturnsFlow';
import {useLoad} from '@/api/useOp';
import {isApiError} from '@/api/errors';
import {cn} from '@/lib/hooks';
import {stockRepository} from '@/repositories/stock.repository';
import {CONDITIONS, returnsRepository as repo, type Condition, type ReturnDetail, type ReturnLine} from '@/repositories/returns.repository';
import {humanize} from '@/components/returns/ReturnsFlow';

type Row = {
  key: number;
  orderLineNo: number;
  batchId: string;
  qty: number;
  condition: Condition;
};
let seq = 0;

/** Batches of the line's product at the return's warehouse (the shipment's own batches are not exposed). */
function BatchPick({line, warehouseId, value, onChange}: {line: ReturnLine; warehouseId: string; value: string; onChange: (id: string) => void}) {
  const res = useLoad(
    sig =>
      stockRepository.productBatches(line.variantId, warehouseId, {
        signal: sig,
      }),
    [line.variantId, warehouseId],
  );
  const list = res.data ?? [];
  return (
    <div className="flex flex-col gap-1">
      <select value={list.some(b => b.batchId === value) ? value : ''} onChange={e => onChange(e.target.value)} aria-label="Batch" className={cn(inputCls, 'w-52')}>
        <option value="">{res.status === 'loading' ? 'Loading batches…' : 'Pick a batch'}</option>
        {list.map(b => (
          <option key={b.batchId} value={b.batchId}>
            {b.batchNo}
            {b.expiryDate ? ` · exp ${b.expiryDate.slice(0, 10)}` : ''}
          </option>
        ))}
      </select>
      <input value={value} onChange={e => onChange(e.target.value.trim())} placeholder="or batch id" aria-label="Batch id" className={cn(inputCls, 'w-52 text-[0.72rem]')} />
    </div>
  );
}

function ReceiveForm({r, reload, reloadList}: {r: ReturnDetail; reload: () => void; reloadList: () => void}) {
  const {can} = useRtScope();
  const w = useWrite();
  const open = r.lines.filter(l => l.receivedQty < l.qty);
  const [rows, setRows] = useState<Row[]>(() =>
    open.map(l => ({
      key: ++seq,
      orderLineNo: l.orderLineNo,
      batchId: '',
      qty: l.qty - l.receivedQty,
      condition: 'INTACT',
    })),
  );
  const [notes, setNotes] = useState('');
  const [conflict, setConflict] = useState<string | null>(null);
  const set = (key: number, p: Partial<Row>) => setRows(rs => rs.map(x => (x.key === key ? {...x, ...p} : x)));
  const lineOf = (n: number) => r.lines.find(l => l.orderLineNo === n)!;
  const ready = rows.length > 0 && rows.every(x => x.batchId && x.qty >= 1);
  const canReceive = can(RK.receive) && ['EXPECTED', 'PICKUP_SCHEDULED', 'PICKED_UP'].includes(r.status);

  if (!canReceive)
    return r.status === 'RECEIVED' ? (
      <Note tone="green">
        Received on {r.receivedAt?.slice(0, 10)} · RT receipt {r.receiptNo ?? '—'}
      </Note>
    ) : null;
  if (!open.length) return <Empty>Every approved unit is already received.</Empty>;

  const submit = async () => {
    setConflict(null);
    const res = await w.run(
      k =>
        repo.receive(
          r.id,
          {
            expectedVersion: r.version,
            lines: rows.map(x => ({
              orderLineNo: x.orderLineNo,
              batchId: x.batchId,
              qty: x.qty,
              condition: x.condition,
            })),
            ...(notes.trim() ? {notes: notes.trim()} : {}),
          },
          k,
        ),
      {
        success: 'Return received into RETURNED',
        reload: () => (reload(), reloadList()),
        // WRONG_BATCH / OVER_RECEIPT: keep the form and show the server's message.
        onError: e => {
          const reason = isApiError(e) ? (e.details as {reason?: string} | undefined)?.reason : undefined;
          if (isApiError(e) && e.status === 409 && (reason === 'WRONG_BATCH' || reason === 'OVER_RECEIPT')) {
            setConflict(e.message);
            return true;
          }
          return false;
        },
      },
    );
    if (res) {
      reload();
      reloadList();
    }
  };

  return (
    <div>
      <RTable head={['Line / product', 'Batch scanned', 'Qty', 'Condition', '']} minW={860}>
        {rows.map(x => {
          const l = lineOf(x.orderLineNo);
          return (
            <tr key={x.key}>
              <RTd>
                <b>{l.name ?? l.sku ?? 'Product'}</b>
                <p className="text-[0.66rem] text-ink-3">
                  Line {l.orderLineNo} · {l.sku} · {l.receivedQty} / {l.qty} received
                </p>
              </RTd>
              <RTd>
                <BatchPick line={l} warehouseId={r.warehouseId} value={x.batchId} onChange={batchId => set(x.key, {batchId})} />
              </RTd>
              <RTd>
                <input
                  type="number"
                  min={1}
                  max={l.qty}
                  value={x.qty}
                  onChange={e =>
                    set(x.key, {
                      qty: Math.max(0, Math.trunc(Number(e.target.value))),
                    })
                  }
                  aria-label="Quantity"
                  className={cn(inputCls, 'w-20')}
                />
              </RTd>
              <RTd>
                <select value={x.condition} onChange={e => set(x.key, {condition: e.target.value as Condition})} aria-label="Condition" className={inputCls}>
                  {CONDITIONS.map(c => (
                    <option key={c} value={c}>
                      {humanize(c)}
                    </option>
                  ))}
                </select>
              </RTd>
              <RTd>
                <div className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Another batch for this line"
                    onClick={() =>
                      setRows(rs => [
                        ...rs,
                        {
                          key: ++seq,
                          orderLineNo: x.orderLineNo,
                          batchId: '',
                          qty: 1,
                          condition: 'INTACT',
                        },
                      ])
                    }
                    className="grid size-8 place-items-center rounded-lg border border-line hover:border-brand">
                    <Plus size={13} />
                  </button>
                  {rows.length > 1 ? (
                    <button type="button" aria-label="Remove row" onClick={() => setRows(rs => rs.filter(y => y.key !== x.key))} className="grid size-8 place-items-center rounded-lg border border-line hover:border-red">
                      <Trash2 size={13} />
                    </button>
                  ) : null}
                </div>
              </RTd>
            </tr>
          );
        })}
      </RTable>
      <label className="mt-3 block text-[0.76rem] text-ink-2">
        Notes (optional)
        <textarea value={notes} onChange={e => setNotes(e.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-lg border border-line bg-surface p-2 text-[0.8rem]" />
      </label>
      {conflict ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
          {conflict}
        </p>
      ) : null}
      <FieldErrors errs={w.fieldErrors} />
      <button type="button" disabled={!ready || w.busy} onClick={submit} className={cn(orangeBtn, 'mt-4')}>
        <PackageCheck size={14} /> {w.busy ? 'Receiving…' : 'Receive into RETURNED'}
      </button>
      <p className="mt-2 text-[0.7rem] text-ink-3">Each batch must be one this shipment delivered for that line; the server checks it and the approved quantity.</p>
    </div>
  );
}

const TABS = [
  {key: 'PICKED_UP', label: 'Picked up'},
  {key: 'EXPECTED,PICKUP_SCHEDULED', label: 'Not picked up yet'},
  {key: 'RECEIVED', label: 'Received'},
] as const;

function Receiving() {
  const {warehouseId} = useRtScope();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('PICKED_UP');
  const list = useReturns({warehouseId, status: tab});
  const [sel, setSel] = useSelected(list.items);
  return (
    <GFPage cfg={RETURNS_FLOW} slug="receiving" section="Return Receiving" sectionSub="Scan each returned batch at the inbound dock; units go into RETURNED stock with an RT receipt." sectionSmall>
      <WithReturn id={sel}>
        {(r, reload) => (
          <GFCard title="Returned item scan" action={<StatusTag s={r.status} label={r.statusLabel} />}>
            <CaseSummary r={r} />
            <div className="mt-4">
              <ReceiveForm key={`${r.id}:${r.version}`} r={r} reload={reload} reloadList={list.reload} />
            </div>
            {r.status === 'RECEIVED' ? (
              <div className="mt-3">
                <SmallBtn href={returnsHref('qc', r.id)} arrow>
                  Grade in QC
                </SmallBtn>
              </div>
            ) : null}
          </GFCard>
        )}
      </WithReturn>
      <GFCard title="Returns at the dock">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ListState list={list} empty="Nothing to receive.">
          <RTable head={['Return', 'Type', 'Shipment', 'Product', 'Units', 'Status', '']} minW={860}>
            {list.items.map(r => (
              <tr key={r.id} className={cn(r.id === sel && 'bg-orange-soft/40')}>
                <RTd className="font-semibold whitespace-nowrap">{r.returnNo}</RTd>
                <RTd>{r.type === 'RTO' ? 'RTO' : 'Customer return'}</RTd>
                <RTd className="whitespace-nowrap">{r.shipmentNo}</RTd>
                <RTd>{r.productSummary ?? '—'}</RTd>
                <RTd>
                  {r.receivedUnits} / {r.units}
                </RTd>
                <RTd>
                  <StatusTag s={r.status} label={r.statusLabel} />
                </RTd>
                <RTd>
                  <button type="button" onClick={() => setSel(r.id)} className="text-[0.76rem] font-semibold text-brand hover:underline">
                    Select
                  </button>
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>
    </GFPage>
  );
}

export default function ReturnReceivingPage() {
  return (
    <Suspense>
      <Receiving />
    </Suspense>
  );
}
