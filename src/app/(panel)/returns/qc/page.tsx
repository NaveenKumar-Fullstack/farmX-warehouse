'use client';
import {Suspense, useState} from 'react';
import {ClipboardCheck} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {useWrite} from '@/components/dashboard/useWrite';
import {CaseSummary, dateText, FieldErrors, humanize, inputCls, ListState, Note, RETURNS_FLOW, returnsHref, RK, StatusTag, Tabs, useReturns, useRtScope, useSelected, WithReturn} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {GRADES, returnsRepository as repo, type Grade, type ReturnDetail} from '@/repositories/returns.repository';

const GRADE_HINT: Record<Grade, string> = {
  RESELLABLE: 'Sealed and saleable: can be restocked',
  DAMAGED: 'Damaged in transit or handling',
  EXPIRED: 'Past or too close to expiry',
  NOT_ELIGIBLE: 'Customer-caused: no credit',
};
type G = {grade: Grade | ''; cold: boolean | null; note: string};

function Inspect({r, reload, reloadList}: {r: ReturnDetail; reload: () => void; reloadList: () => void}) {
  const {can} = useRtScope();
  const w = useWrite();
  const editable = can(RK.receive) && r.status === 'RECEIVED';
  const [g, setG] = useState<Record<string, G>>(() => Object.fromEntries(r.units.map(u => [u.id, {grade: u.grade ?? '', cold: u.coldChainIntact, note: u.note ?? ''}])));
  const set = (id: string, p: Partial<G>) => setG(s => ({...s, [id]: {...s[id]!, ...p}}));
  const nameOf = (n: number) => {
    const l = r.lines.find(x => x.orderLineNo === n);
    return l ? `${l.name ?? 'Product'} · ${l.sku ?? ''}` : `Line ${n}`;
  };
  const ready = r.units.length > 0 && r.units.every(u => g[u.id]?.grade && (!r.biological || g[u.id]?.cold !== null));
  const graded = r.units.filter(u => g[u.id]?.grade).length;

  return (
    <div>
      {r.biological ? <Note tone="orange">Cold-chain return: confirm for every unit whether the cold chain stayed intact.</Note> : null}
      <RTable head={['Unit (product / batch)', 'Qty', 'Condition at dock', 'Grade', ...(r.biological ? ['Cold chain'] : []), 'Note']} minW={980}>
        {r.units.map(u => {
          const s = g[u.id]!;
          return (
            <tr key={u.id}>
              <RTd>
                <b>{nameOf(u.orderLineNo)}</b>
                <p className="text-[0.66rem] text-ink-3">
                  Batch {u.batchNo ?? '—'}
                  {u.expiryDate ? ` · exp ${u.expiryDate.slice(0, 10)}` : ''}
                </p>
              </RTd>
              <RTd>{u.qty}</RTd>
              <RTd>
                <StatusTag s={u.condition} />
              </RTd>
              <RTd>
                {editable ? (
                  <select value={s.grade} onChange={e => set(u.id, {grade: e.target.value as Grade})} aria-label="Grade" title={s.grade ? GRADE_HINT[s.grade] : undefined} className={inputCls}>
                    <option value="">Grade…</option>
                    {GRADES.map(x => (
                      <option key={x} value={x}>
                        {humanize(x)}
                      </option>
                    ))}
                  </select>
                ) : (
                  <StatusTag s={u.grade} />
                )}
              </RTd>
              {r.biological ? (
                <RTd>
                  {editable ? (
                    <select
                      value={s.cold === null ? '' : s.cold ? 'yes' : 'no'}
                      onChange={e =>
                        set(u.id, {
                          cold: e.target.value === '' ? null : e.target.value === 'yes',
                        })
                      }
                      aria-label="Cold chain intact"
                      className={inputCls}>
                      <option value="">—</option>
                      <option value="yes">Intact</option>
                      <option value="no">Broken</option>
                    </select>
                  ) : u.coldChainIntact === null ? (
                    '—'
                  ) : u.coldChainIntact ? (
                    'Intact'
                  ) : (
                    <span className="font-semibold text-red">Broken</span>
                  )}
                </RTd>
              ) : null}
              <RTd>{editable ? <input value={s.note} maxLength={500} onChange={e => set(u.id, {note: e.target.value})} aria-label="Note" className={cn(inputCls, 'w-48')} /> : (u.note ?? '—')}</RTd>
            </tr>
          );
        })}
      </RTable>
      <FieldErrors errs={w.fieldErrors} />
      {editable ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!ready || w.busy}
            onClick={async () => {
              const res = await w.run(
                k =>
                  repo.inspect(
                    r.id,
                    {
                      expectedVersion: r.version,
                      units: r.units.map(u => {
                        const s = g[u.id]!;
                        return {
                          unitId: u.id,
                          grade: s.grade as Grade,
                          ...(r.biological && s.cold !== null ? {coldChainIntact: s.cold} : {}),
                          ...(s.note.trim() ? {note: s.note.trim()} : {}),
                        };
                      }),
                    },
                    k,
                  ),
                {
                  success: 'Grades saved: return inspected',
                  reload: () => (reload(), reloadList()),
                },
              );
              if (res) {
                reload();
                reloadList();
              }
            }}
            className={orangeBtn}>
            <ClipboardCheck size={14} /> {w.busy ? 'Saving…' : 'Save grades'}
          </button>
          <span className="text-[0.76rem] text-ink-2">
            {graded} / {r.units.length} graded
          </span>
        </div>
      ) : r.status === 'INSPECTED' ? (
        <div className="mt-3 flex items-center gap-3">
          <Note tone="green">Inspected {dateText(r.inspectedAt, true)}</Note>
          <SmallBtn href={returnsHref('disposition', r.id)} arrow>
            Decide disposition
          </SmallBtn>
        </div>
      ) : null}
    </div>
  );
}

const TABS = [
  {key: 'RECEIVED', label: 'To grade'},
  {key: 'INSPECTED', label: 'Graded'},
] as const;

function Qc() {
  const {warehouseId} = useRtScope();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('RECEIVED');
  const list = useReturns({warehouseId, status: tab});
  const [sel, setSel] = useSelected(list.items);
  return (
    <GFPage cfg={RETURNS_FLOW} slug="qc" section="Return QC" sectionSub="Grade every received unit before it can be restocked, held for quality, sent back to the vendor or disposed of." sectionSmall>
      <WithReturn id={sel}>
        {(r, reload) => (
          <>
            <GFCard title="Return under inspection" action={<StatusTag s={r.status} label={r.statusLabel} />}>
              <CaseSummary r={r} />
            </GFCard>
            <GFCard title="Return QC checklist" action={<span className="text-[0.76rem] font-semibold text-ink-2">{r.units.length} unit rows</span>}>
              <Inspect key={`${r.id}:${r.version}`} r={r} reload={reload} reloadList={list.reload} />
            </GFCard>
          </>
        )}
      </WithReturn>
      <GFCard title="Returns in QC">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <ListState list={list} empty="Nothing waiting for QC.">
          <RTable head={['Return', 'Type', 'Product', 'Received', 'Status', '']} minW={760}>
            {list.items.map(r => (
              <tr key={r.id} className={cn(r.id === sel && 'bg-orange-soft/40')}>
                <RTd className="font-semibold whitespace-nowrap">{r.returnNo}</RTd>
                <RTd>{r.type === 'RTO' ? 'RTO' : 'Customer return'}</RTd>
                <RTd>{r.productSummary ?? '—'}</RTd>
                <RTd className="whitespace-nowrap">{dateText(r.receivedAt)}</RTd>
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

export default function ReturnQcPage() {
  return (
    <Suspense>
      <Qc />
    </Suspense>
  );
}
