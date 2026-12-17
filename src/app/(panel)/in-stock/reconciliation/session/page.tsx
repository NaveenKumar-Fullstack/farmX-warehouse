'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {CheckCircle2, Pause, Play, ScanLine, Snowflake, UserPlus, XCircle} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {InvBtn, InvCard, InvCrumbs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {CounterPicker, CountPill, ReasonModal} from '@/components/stock/CountParts';
import {ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {countRepository as C, type CountDetail, type CountLine} from '@/repositories/inventory-count.repository';
import {useCan} from '@/store/shell';

const CRUMBS = [{label: 'Inventory Management', href: '/in-stock'}, {label: 'Reconciliation', href: '/in-stock/reconciliation'}, {label: '03.12 Reconciliation Session'}];
const REVIEWED = ['VARIANCE', 'RECOUNT', 'PENDING_APPROVAL', 'COMPLETED'];
const signed = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));
/** Aisle = the bin code up to its last segment (e.g. A-03-07 → A-03); display grouping of the server's lines. */
const aisleOf = (l: CountLine) => {
  const c = l.bin.code ?? '—';
  const parts = c.split(/[-/.]/);
  return parts.length > 1 ? parts.slice(0, -1).join('-') : c;
};

/** 03.12 Reconciliation Session = one count: team, per-aisle progress, pause (N50) / resume (N51), complete (submit). */
function SessionPage() {
  const id = useSearchParams().get('count');
  return id ? <Session countId={id} /> : <Sessions />;
}

function Sessions() {
  const {warehouseId} = useDashScope();
  const list = useLoad(sig => C.list({warehouseId, status: 'FROZEN,IN_PROGRESS,VARIANCE,RECOUNT,PENDING_APPROVAL'}, 1, 50, {signal: sig}), [warehouseId]);
  return (
    <div className="rise space-y-5">
      <InvCrumbs items={CRUMBS} />
      <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Reconciliation Sessions</h1>
      <InvCard title="Active sessions" note="(counts being counted or reviewed)">
        <Block s={list} h="h-40">
          {d => (
            <InvTable head={['Count', 'Scope', 'Team', 'Items', 'Status', '']}>
              {d.items.map(c => (
                <tr key={c.id}>
                  <Td className="font-mono font-semibold">{c.countNo}</Td>
                  <Td>{c.scopeLabel}</Td>
                  <Td>{c.counters.map(p => p.name ?? p.id).join(', ') || '—'}</Td>
                  <Td>{c.itemsToCount === null ? '—' : nf(c.itemsToCount)}</Td>
                  <Td>
                    <CountPill status={c.status} paused={c.paused} />
                  </Td>
                  <Td>
                    <Link href={`/in-stock/reconciliation/session?count=${c.id}`} className="text-[0.84rem] font-semibold text-brand hover:underline">
                      Open
                    </Link>
                  </Td>
                </tr>
              ))}
              {!d.items.length ? (
                <tr>
                  <Td className="py-8 text-center text-ink-3">No active sessions. Create a count in the planner.</Td>
                </tr>
              ) : null}
            </InvTable>
          )}
        </Block>
      </InvCard>
    </div>
  );
}

function Session({countId}: {countId: string}) {
  const can = useCan();
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const count = useLoad(sig => C.get(countId, {signal: sig}), [countId, tick]);
  const lines = useLoad(sig => C.lines(countId, {signal: sig}), [countId, tick]);
  const reviewed = !!count.data && REVIEWED.includes(count.data.status);
  const variance = useLoad(sig => (reviewed ? C.variance(countId, {signal: sig}) : Promise.resolve(null)), [countId, reviewed, tick]);
  const [dialog, setDialog] = useState<'pause' | 'unfreeze' | 'cancel' | 'team' | null>(null);
  const act = useWrite();
  const ls = useMemo(() => lines.data ?? [], [lines.data]);
  const aisles = useMemo(() => {
    const m = new Map<string, {total: number; done: number}>();
    for (const l of ls) {
      const a = m.get(aisleOf(l)) ?? {total: 0, done: 0};
      a.total += 1;
      if (l.countedQty !== null) a.done += 1;
      m.set(aisleOf(l), a);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [ls]);
  const c = count.data;
  if (!c) return <Block s={count} h="h-96">{() => null}</Block>;
  const done = ls.filter(l => l.countedQty !== null).length;
  const pct = ls.length ? Math.round((done / ls.length) * 100) : 0;
  const manage = can('counts.manage');
  const counter = can('counts.count') || manage;
  const counting = ['FROZEN', 'IN_PROGRESS', 'RECOUNT'].includes(c.status);
  const feed = (variance.data?.lines ?? []).filter(l => l.variance !== 0);
  const timeline = (
    [
      ['Created', c.createdAt],
      ['Frozen', c.frozenAt],
      ['Counting started', c.startedAt],
      [c.paused ? `Paused${c.pauseReason ? ` · ${c.pauseReason}` : ''}` : null, c.pausedAt],
      ['Submitted', c.submittedAt],
      ...c.recounts.map(r => [`Recount ${r.recountNo} ${label(r.status).toLowerCase()}`, r.submittedAt] as const),
      ['Completed', c.completedAt],
      [`Cancelled${c.cancelReason ? ` · ${c.cancelReason}` : ''}`, c.cancelledAt],
    ] as const
  ).filter((x): x is readonly [string, string] => !!x[0] && !!x[1]);
  const resume = async () => {
    const r = await act.run(key => C.resume(countId, key), {success: 'Session resumed', reload});
    if (r) reload();
  };
  const reason = async (kind: 'pause' | 'unfreeze' | 'cancel', text: string) => {
    const r = await act.run(key => (kind === 'pause' ? C.pause(countId, text, key) : kind === 'unfreeze' ? C.unfreeze(countId, text, key) : C.cancel(countId, text, key)), {
      success: kind === 'pause' ? 'Session paused' : kind === 'unfreeze' ? 'Bins unfrozen' : 'Count cancelled',
      reload,
    });
    if (r) {
      setDialog(null);
      reload();
    }
  };

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={CRUMBS} />
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">
            Session {c.countNo} <CountPill status={c.status} paused={c.paused} />
          </h1>
          <p className="text-[0.9rem] text-ink-2">
            {c.scopeLabel} · {label(c.countType)} · {nf(c.binCount)} bins{c.blind ? ' · blind' : ''}
            {c.dueAt ? ` · due ${timeText(c.dueAt)}` : ''}
          </p>
        </div>
        {manage && !['COMPLETED', 'CANCELLED'].includes(c.status) ? (
          <InvBtn onClick={() => setDialog('team')}>
            <UserPlus size={16} /> Add Team Member
          </InvBtn>
        ) : null}
        {counter && counting && !c.paused ? (
          <InvBtn onClick={() => setDialog('pause')}>
            <Pause size={16} /> Pause
          </InvBtn>
        ) : null}
        {counter && c.paused ? (
          <InvBtn onClick={resume} disabled={act.busy}>
            <Play size={16} /> Resume
          </InvBtn>
        ) : null}
        {manage && c.status === 'FROZEN' ? (
          <InvBtn onClick={() => setDialog('unfreeze')}>
            <Snowflake size={16} /> Unfreeze
          </InvBtn>
        ) : null}
        {manage && !['COMPLETED', 'CANCELLED', 'PENDING_APPROVAL'].includes(c.status) ? (
          <InvBtn onClick={() => setDialog('cancel')}>
            <XCircle size={16} /> Cancel
          </InvBtn>
        ) : null}
        {counter && counting && !c.paused ? (
          <InvBtn variant="orange" href={`/in-stock/cycle-count/scan?count=${c.id}`}>
            <ScanLine size={16} /> Count &amp; complete
          </InvBtn>
        ) : null}
        {reviewed ? (
          <InvBtn variant="orange" href={`/in-stock/cycle-count/review?count=${c.id}`}>
            <CheckCircle2 size={16} /> Review results
          </InvBtn>
        ) : null}
      </div>
      {c.paused ? (
        <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-[0.88rem] text-amber">
          Paused {c.pausedAt ? timeText(c.pausedAt) : ''}
          {c.pauseReason ? ` · ${c.pauseReason}` : ''}. Every counter is locked until it resumes.
        </p>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <InvCard title="Counting Progress">
              <p className="text-[2.2rem] font-bold">{pct}%</p>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand" style={{width: `${pct}%`}} />
              </div>
              <p className="mt-3 text-[0.86rem] text-ink-2">
                {nf(done)} of {nf(ls.length)} lines counted · {nf(c.frozenBins)} bins frozen
              </p>
              {c.blind ? <p className="mt-1 text-[0.78rem] text-ink-3">Blind count: system quantities stay hidden from counters.</p> : null}
            </InvCard>
            <InvCard title="Zone / Aisle Progress" note="(by bin code)">
              <ul className="thin-scroll max-h-52 space-y-2.5 overflow-y-auto">
                {aisles.map(([a, p]) => (
                  <li key={a} className="grid grid-cols-[80px_1fr_60px] items-center gap-3 text-[0.86rem]">
                    <span className="font-mono">{a}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-brand" style={{width: `${(p.done / p.total) * 100}%`}} />
                    </span>
                    <span className="text-right text-ink-2">
                      {p.done}/{p.total}
                    </span>
                  </li>
                ))}
                {!aisles.length ? <li className="text-[0.86rem] text-ink-3">{lines.status === 'loading' ? 'Loading…' : 'Lines appear when the bins are frozen.'}</li> : null}
              </ul>
            </InvCard>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <InvCard title="Assigned Count Tasks" note="(team)">
              <ul className="space-y-2">
                {c.counters.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-2 text-[0.88rem]">
                    <span className="grid size-8 place-items-center rounded-full bg-orange-soft text-[0.8rem] font-semibold text-brand">{(p.name ?? '?').slice(0, 1).toUpperCase()}</span>
                    <span className="flex-1">{p.name ?? p.id}</span>
                    {i === 0 ? <Pill tone="orange">Lead</Pill> : <Pill tone="grey">Counter</Pill>}
                  </li>
                ))}
                {!c.counters.length ? <li className="text-[0.86rem] text-ink-3">No counter assigned yet.</li> : null}
              </ul>
              <p className="mt-3 text-[0.78rem] text-ink-3">
                Per-counter progress and team capacity <ComingSoon className="ml-1" />
              </p>
            </InvCard>
            <InvCard title="Discrepancy Feed" note={reviewed ? `(${feed.length})` : ''}>
              {reviewed ? (
                <ul className="thin-scroll max-h-56 space-y-2 overflow-y-auto">
                  {feed.map(l => (
                    <li key={l.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[0.84rem]">
                      <span className="font-mono">{l.bin.code}</span>
                      <span className="min-w-0 flex-1 truncate">{l.product.name}</span>
                      <span className={cn('font-semibold', l.variance < 0 ? 'text-red' : 'text-green')}>{signed(l.variance)}</span>
                      {l.needsRecount ? <Pill tone="red">Recount</Pill> : null}
                    </li>
                  ))}
                  {!feed.length ? <li className="text-[0.86rem] text-ink-3">No discrepancies. Every line matched.</li> : null}
                </ul>
              ) : (
                <p className="text-[0.86rem] text-ink-2">Discrepancies appear once the count is submitted.</p>
              )}
            </InvCard>
          </div>

          <InvCard title="Count Sheets" note={`(${ls.length} lines)`}>
            <Block s={lines} h="h-40">
              {() => (
                <InvTable minW={760} head={['#', 'Bin', 'Product', 'Batch', 'System', 'Counted', 'Recount']}>
                  {ls.map(l => (
                    <tr key={l.id}>
                      <Td className="text-ink-3">{l.lineNo}</Td>
                      <Td className="font-mono">{l.bin.code ?? '—'}</Td>
                      <Td>
                        {l.product.name ?? '—'} <span className="font-mono text-[0.74rem] text-ink-3">{l.product.sku ?? ''}</span>
                      </Td>
                      <Td>{l.batch.batchNo ?? '—'}</Td>
                      <Td>{l.systemQty === null ? '—' : nf(l.systemQty)}</Td>
                      <Td>{l.countedQty === null ? '—' : nf(l.countedQty)}</Td>
                      <Td>{l.recountQty === null ? '—' : nf(l.recountQty)}</Td>
                    </tr>
                  ))}
                  {!ls.length ? (
                    <tr>
                      <Td className="py-8 text-center text-ink-3">No lines yet.</Td>
                    </tr>
                  ) : null}
                </InvTable>
              )}
            </Block>
          </InvCard>
        </div>

        <div className="space-y-5">
          <InvCard title="Session Timeline">
            <ol className="space-y-3 border-l border-line pl-4">
              {timeline.map(([l, at]) => (
                <li key={l + at} className="relative text-[0.86rem]">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand" />
                  {l}
                  <span className="block text-[0.76rem] text-ink-3">{timeText(at)}</span>
                </li>
              ))}
            </ol>
          </InvCard>
          <InvCard title="Session Notes">
            <p className="text-[0.86rem] text-ink-2">{c.remarks ?? '—'}</p>
            {c.adjustmentId ? <p className="mt-2 text-[0.84rem]">An adjustment was raised from this count and awaits approval.</p> : null}
          </InvCard>
        </div>
      </div>

      {dialog === 'team' ? <TeamModal count={c} onClose={() => setDialog(null)} onDone={() => (setDialog(null), reload())} /> : null}
      {dialog === 'pause' ? <ReasonModal title="Pause session" sub="Bins stay frozen; all counters are locked until resume." primary="Pause" busy={act.busy} onClose={() => setDialog(null)} onSubmit={t => reason('pause', t)} /> : null}
      {dialog === 'unfreeze' ? <ReasonModal title="Unfreeze bins" sub="Releases the bins and drops the snapshot; the count returns to scheduled." primary="Unfreeze" busy={act.busy} onClose={() => setDialog(null)} onSubmit={t => reason('unfreeze', t)} /> : null}
      {dialog === 'cancel' ? <ReasonModal title={`Cancel ${c.countNo}`} sub="Unfreezes the bins and closes the count." primary="Cancel count" tone="red" busy={act.busy} onClose={() => setDialog(null)} onSubmit={t => reason('cancel', t)} /> : null}
    </div>
  );
}

function TeamModal({count, onClose, onDone}: {count: CountDetail; onClose: () => void; onDone: () => void}) {
  const [team, setTeam] = useState<string[]>(count.counters.map(p => p.id));
  const write = useWrite();
  const go = async () => {
    if (!team.length) return write.setFieldErrors({counterIds: 'Pick at least one counter.'});
    const r = await write.run(key => C.assign(count.id, {counterId: team[0], counterIds: team}, key), {success: 'Team updated'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Add Team Member" sub={`Counters on ${count.countNo}; the first is the lead.`} primary="Save team" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Counters" required>
        <CounterPicker value={team} onChange={setTeam} />
      </FlowField>
    </FieldModal>
  );
}

export default function ReconciliationSessionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SessionPage />
    </Suspense>
  );
}
