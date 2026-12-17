'use client';
import {Suspense, useState} from 'react';
import {CheckCircle2} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {business409, CaseSummary, dateText, FieldErrors, humanize, inputCls, ListState, Note, RETURNS_FLOW, returnsHref, RK, StatusTag, Tabs, useReturns, useRtScope, useSelected, WithReturn} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {returnsRepository as repo, type DispositionAction, type ReturnDetail} from '@/repositories/returns.repository';

const ACTION_TEXT: Record<DispositionAction, string> = {
  RESTOCK: 'Restock (back to available)',
  HOLD: 'Quality hold',
  RTV: 'Hold → return to vendor',
  DISPOSAL: 'Hold → disposal',
};
type D = {action: DispositionAction | ''; note: string};

function Decide({r, reload, reloadList}: {r: ReturnDetail; reload: () => void; reloadList: () => void}) {
  const {can} = useRtScope();
  const w = useWrite();
  const [msg, setMsg] = useState<string | null>(null);
  const base = can(RK.receive) && r.status === 'INSPECTED';
  const canRestock = base && can(RK.restock);
  const canHold = base && can(RK.hold);
  const open = r.units.filter(u => u.disposition === null);
  const [d, setD] = useState<Record<string, D>>(() => Object.fromEntries(open.map(u => [u.id, {action: '', note: ''}])));
  const set = (id: string, p: Partial<D>) => setD(s => ({...s, [id]: {...s[id]!, ...p}}));
  const allowed = (grade: string | null): DispositionAction[] => [...(canRestock && grade === 'RESELLABLE' ? (['RESTOCK'] as const) : []), ...(canHold ? (['HOLD', 'RTV', 'DISPOSAL'] as const) : [])];
  const chosen = open.filter(u => d[u.id]?.action);
  const ready = chosen.length > 0 && chosen.every(u => (d[u.id]?.note.trim().length ?? 0) >= 5);
  const editable = canRestock || canHold;
  const nameOf = (n: number) => {
    const l = r.lines.find(x => x.orderLineNo === n);
    return l ? `${l.name ?? 'Product'} · ${l.sku ?? ''}` : `Line ${n}`;
  };

  return (
    <div>
      <Note>Restock is for resellable units only (cold-chain restock needs Super Admin). Hold, RTV and disposal open a W14 quality hold; its investigation makes the final call.</Note>
      <RTable head={['Unit (product / batch)', 'Qty', 'Grade', 'Disposition', 'Note (min 5 chars)']} minW={980}>
        {r.units.map(u => {
          const s = d[u.id];
          const opts = allowed(u.grade);
          return (
            <tr key={u.id}>
              <RTd>
                <b>{nameOf(u.orderLineNo)}</b>
                <p className="text-[0.66rem] text-ink-3">
                  Batch {u.batchNo ?? '—'} · {u.coldChainIntact === false ? 'cold chain broken' : humanize(u.condition)}
                </p>
              </RTd>
              <RTd>{u.qty}</RTd>
              <RTd>
                <StatusTag s={u.grade} />
              </RTd>
              <RTd>
                {u.disposition ? (
                  <span>
                    <StatusTag s={u.disposition} label={ACTION_TEXT[u.disposition]} />
                    {u.dispositionRef ? <span className="ml-1 text-[0.7rem] text-ink-3">{u.dispositionRef}</span> : null}
                  </span>
                ) : editable && s && opts.length ? (
                  <select value={s.action} onChange={e => set(u.id, {action: e.target.value as DispositionAction})} aria-label="Disposition" className={inputCls}>
                    <option value="">Choose…</option>
                    {opts.map(a => (
                      <option key={a} value={a}>
                        {ACTION_TEXT[a]}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-ink-3">Pending</span>
                )}
              </RTd>
              <RTd>{!u.disposition && editable && s ? <input value={s.note} maxLength={500} onChange={e => set(u.id, {note: e.target.value})} aria-label="Note" className={cn(inputCls, 'w-56')} /> : (u.note ?? '—')}</RTd>
            </tr>
          );
        })}
      </RTable>
      {msg ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
          {msg}
        </p>
      ) : null}
      <FieldErrors errs={w.fieldErrors} />
      {editable && open.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!ready || w.busy}
            onClick={async () => {
              const res = await w.run(
                k =>
                  repo.disposition(
                    r.id,
                    {
                      expectedVersion: r.version,
                      units: chosen.map(u => ({
                        unitId: u.id,
                        action: d[u.id]!.action as DispositionAction,
                        note: d[u.id]!.note.trim(),
                      })),
                    },
                    k,
                  ),
                {
                  success: 'Disposition recorded',
                  reload: () => (reload(), reloadList()),
                  onError: business409(setMsg),
                },
              );
              if (res) {
                reload();
                reloadList();
              }
            }}
            className={orangeBtn}>
            <CheckCircle2 size={14} /> {w.busy ? 'Saving…' : `Confirm ${chosen.length} unit row${chosen.length === 1 ? '' : 's'}`}
          </button>
          <span className="text-[0.76rem] text-ink-2">{open.length} still open · the return closes when every unit is done</span>
        </div>
      ) : null}
      {r.status === 'CLOSED' ? (
        <div className="mt-3 flex items-center gap-3">
          <Note tone="green">Closed {dateText(r.closedAt, true)}</Note>
          <SmallBtn href={returnsHref('refund', r.id)} arrow>
            Refund status
          </SmallBtn>
        </div>
      ) : null}
    </div>
  );
}

const TABS = [
  {key: 'INSPECTED', label: 'To decide'},
  {key: 'CLOSED', label: 'Closed'},
] as const;

function Disposition() {
  const {warehouseId} = useRtScope();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('INSPECTED');
  const list = useReturns({warehouseId, status: tab});
  const [sel, setSel] = useSelected(list.items);
  return (
    <GFPage cfg={RETURNS_FLOW} slug="disposition" section="Return Disposition" sectionSub="Decide what happens to each graded unit: back to stock, or a quality hold for return-to-vendor or disposal." sectionSmall>
      <WithReturn id={sel}>
        {(r, reload) => (
          <>
            <GFCard title="Return after QC" action={<StatusTag s={r.status} label={r.statusLabel} />}>
              <CaseSummary r={r} />
            </GFCard>
            <GFCard title="Choose disposition">
              <Decide key={`${r.id}:${r.version}`} r={r} reload={reload} reloadList={list.reload} />
            </GFCard>
          </>
        )}
      </WithReturn>
      <GFCard title="Returns awaiting disposition">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ListState list={list} empty="Nothing waiting for a disposition.">
          <RTable head={['Return', 'Type', 'Product', 'Units', 'Status', '']} minW={760}>
            {list.items.map(r => (
              <tr key={r.id} className={cn(r.id === sel && 'bg-orange-soft/40')}>
                <RTd className="font-semibold whitespace-nowrap">{r.returnNo}</RTd>
                <RTd>{r.type === 'RTO' ? 'RTO' : 'Customer return'}</RTd>
                <RTd>{r.productSummary ?? '—'}</RTd>
                <RTd>{r.receivedUnits}</RTd>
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

export default function ReturnDispositionPage() {
  return (
    <Suspense>
      <Disposition />
    </Suspense>
  );
}
