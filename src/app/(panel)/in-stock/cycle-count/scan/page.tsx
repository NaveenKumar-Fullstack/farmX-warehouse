'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {Barcode, CornerDownLeft, Lock, Pause, Play, Save, Send, Snowflake, UserPlus} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {InvBtn, InvCrumbs, Pill} from '@/components/inventory/InvKit';
import {CounterPicker, CountPill, ReasonModal} from '@/components/stock/CountParts';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {countRepository as C, type CountDetail, type CountLine} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const sgn = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));
type Pending = {binCode: string; code: string; countedQty: number};

/** 03.16 / 03.36–03.37 Cycle Count Scanner: freeze → count (blind hides system qty server-side) → save → submit; recounts too. */
function ScannerPage() {
  const sp = useSearchParams();
  const countId = sp.get('count');
  return countId ? <Scanner countId={countId} /> : <PickCount />;
}

function PickCount() {
  const {warehouseId} = useDashScope();
  const list = useLoad(sig => C.list({warehouseId, status: 'SCHEDULED,FROZEN,IN_PROGRESS,RECOUNT'}, 1, 50, {signal: sig}), [warehouseId]);
  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Cycle Count', href: '/in-stock/cycle-count'}, {label: 'Cycle Count Scanner'}]} />
      <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Cycle Count Scanner</h1>
      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
        <h2 className="mb-3 font-semibold">Pick a count to work on</h2>
        <Block s={list} h="h-40">
          {d => (
            <ul className="divide-y divide-line">
              {d.items.map(c => (
                <li key={c.id}>
                  <Link href={`/in-stock/cycle-count/scan?count=${c.id}`} className="flex items-center gap-3 px-2 py-3 hover:bg-surface-2">
                    <span className="font-mono text-[0.86rem] font-semibold">{c.countNo}</span>
                    <span className="flex-1 text-[0.88rem]">{c.scopeLabel}</span>
                    <span className="text-[0.82rem] text-ink-2">{c.counter?.name ?? 'Unassigned'}</span>
                    <CountPill status={c.status} paused={c.paused} />
                  </Link>
                </li>
              ))}
              {!d.items.length ? <li className="py-8 text-center text-ink-3">No counts waiting to be counted.</li> : null}
            </ul>
          )}
        </Block>
      </section>
    </div>
  );
}

function Scanner({countId}: {countId: string}) {
  const router = useRouter();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const count = useLoad(sig => C.get(countId, {signal: sig}), [countId, tick]);
  const lines = useLoad(sig => C.lines(countId, {signal: sig}), [countId, tick]);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [pending, setPending] = useState<Pending[]>([]);
  const [bin, setBin] = useState('');
  const [code, setCode] = useState('');
  const [dialog, setDialog] = useState<'freeze' | 'pause' | 'assign' | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const save = useWrite();
  const submit = useWrite();
  const act = useWrite();
  const c = count.data;
  const ls = useMemo(() => lines.data ?? [], [lines.data]);
  const openRecount = c?.recounts.find(r => r.status === 'OPEN') ?? null;
  const recountMode = c?.status === 'RECOUNT' && !!openRecount;
  // Start from the server's saved counts whenever the lines reload.
  useEffect(() => {
    setQty(Object.fromEntries(ls.filter(l => (recountMode ? l.recountQty : l.countedQty) !== null).map(l => [l.id, (recountMode ? l.recountQty : l.countedQty) as number])));
  }, [ls, recountMode]);
  const canCount = can('counts.count') || can('counts.manage');
  const counting = !!c && ['FROZEN', 'IN_PROGRESS', 'RECOUNT'].includes(c.status) && !c.paused;
  const done = ls.filter(l => qty[l.id] !== undefined).length;

  const scan = () => {
    const raw = code.trim();
    if (!raw) return;
    setCode('');
    const hitBin = ls.find(l => l.bin.code?.toUpperCase() === raw.toUpperCase());
    if (hitBin) {
      setBin(hitBin.bin.code ?? '');
      toast.info('Bin', hitBin.bin.code ?? '');
      return;
    }
    if (!bin) return toast.error('Scan a bin first', 'Scan the bin label, then the items in it.');
    const up = raw.toUpperCase();
    const line = ls.find(l => l.bin.code === bin && (l.batch.batchNo?.toUpperCase() === up || l.product.sku?.toUpperCase() === up));
    if (line) {
      setQty(s => ({...s, [line.id]: (s[line.id] ?? 0) + 1}));
      return;
    }
    // Unit QR / label / GTIN: the server matches it at submit (lines by binCode + code).
    setPending(p => {
      const i = p.findIndex(x => x.binCode === bin && x.code === raw);
      if (i < 0) return [...p, {binCode: bin, code: raw, countedQty: 1}];
      return p.map((x, j) => (j === i ? {...x, countedQty: x.countedQty + 1} : x));
    });
  };
  const draft = async () => {
    const body = Object.entries(qty).map(([lineId, countedQty]) => ({lineId, countedQty}));
    if (!body.length) return toast.info('Nothing to save yet');
    const r = await save.run(key => C.progress(countId, body, key), {success: 'Progress saved', reload});
    if (r) reload();
  };
  const send = async () => {
    if (!c) return;
    if (recountMode) {
      const body = Object.entries(qty).map(([lineId, countedQty]) => ({lineId, countedQty}));
      if (!body.length) return toast.error('Count the recount lines first');
      const r = await submit.run(key => C.submitRecount(countId, openRecount!.id, {lines: body}, key), {success: 'Recount submitted', reload});
      if (r) router.push(`/in-stock/cycle-count/review?count=${countId}`);
      return;
    }
    const missing = ls.filter(l => qty[l.id] === undefined);
    if (missing.length && !pending.length) return toast.error('Lines not counted', `${missing.length} line(s) still need a quantity (0 if empty).`);
    const r = await submit.run(key => C.submit(countId, {lines: [...Object.entries(qty).map(([lineId, countedQty]) => ({lineId, countedQty})), ...pending]}, key), {success: 'Count submitted', reload});
    if (r) router.push(`/in-stock/cycle-count/review?count=${countId}`);
  };
  const resume = async () => {
    const r = await act.run(key => C.resume(countId, key), {success: 'Count resumed', reload});
    if (r) reload();
  };

  if (!c) return <Block s={count} h="h-96">{() => null}</Block>;
  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Cycle Count', href: '/in-stock/cycle-count'}, {label: 'Cycle Count Scanner'}]} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Cycle Count Scanner</h1>
          <p className="flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-2">
            <span className="font-mono font-semibold">{c.countNo}</span> · {c.scopeLabel} <CountPill status={c.status} paused={c.paused} />
            {c.blind ? <Pill tone="purple">Blind</Pill> : null}
            {recountMode ? <Pill tone="amber">Recount {openRecount!.recountNo}</Pill> : null}
          </p>
        </div>
        {can('counts.manage') && c.status === 'SCHEDULED' ? (
          <InvBtn variant="orange" onClick={() => setDialog('freeze')}>
            <Snowflake size={16} /> Freeze &amp; start
          </InvBtn>
        ) : null}
        {can('counts.manage') && !['COMPLETED', 'CANCELLED'].includes(c.status) ? (
          <InvBtn onClick={() => setDialog('assign')}>
            <UserPlus size={16} /> Team
          </InvBtn>
        ) : null}
        {canCount && c.paused ? (
          <InvBtn onClick={resume} disabled={act.busy}>
            <Play size={16} /> Resume
          </InvBtn>
        ) : null}
        {canCount && counting ? (
          <InvBtn onClick={() => setDialog('pause')}>
            <Pause size={16} /> Pause
          </InvBtn>
        ) : null}
      </div>
      {c.paused ? <p className="rounded-xl bg-amber-soft px-4 py-2.5 text-[0.88rem] text-amber">Paused {c.pausedAt ? timeText(c.pausedAt) : ''}{c.pauseReason ? ` · ${c.pauseReason}` : ''}. Counting is locked until someone resumes.</p> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="mb-2 flex items-center gap-2 font-semibold">
            <Barcode size={17} className="text-brand" /> Scan
          </h2>
          <p className="mb-3 text-[0.82rem] text-ink-2">Scan the bin label, then each item (batch no., SKU or unit QR).</p>
          <div className="flex h-11 items-center gap-2 rounded-xl border border-line px-3">
            <input ref={input} value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && scan()} disabled={!counting || !canCount} placeholder={counting ? 'Scan or type a code' : 'Not counting'} aria-label="Scan code" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
            <button type="button" aria-label="Submit code" onClick={scan} disabled={!counting} className="grid size-7 place-items-center rounded-md border border-line">
              <CornerDownLeft size={14} />
            </button>
          </div>
          <p className="mt-3 text-[0.84rem]">
            Current bin: <span className="font-mono font-semibold">{bin || '—'}</span>
          </p>
          {pending.length ? (
            <div className="mt-3 rounded-lg bg-surface-2 p-2 text-[0.8rem]">
              <p className="mb-1 font-semibold">Codes the server will match at submit ({pending.length})</p>
              {pending.map(p => (
                <p key={`${p.binCode}${p.code}`} className="font-mono">
                  {p.binCode} · {p.code} × {p.countedQty}
                </p>
              ))}
            </div>
          ) : null}
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Progress</h2>
          <p className="text-[2rem] font-bold">
            {nf(done)} <span className="text-[1rem] font-normal text-ink-3">/ {nf(ls.length)} lines</span>
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-brand" style={{width: `${ls.length ? (done / ls.length) * 100 : 0}%`}} />
          </div>
          <p className="mt-3 text-[0.82rem] text-ink-2">
            {c.itemsToCount === null ? 'Lines appear when the bins are frozen.' : `${nf(c.frozenBins)} bins frozen${c.frozenAt ? ` · ${timeText(c.frozenAt)}` : ''}`}
          </p>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Team</h2>
          <ul className="space-y-1 text-[0.88rem]">
            {c.counters.map((p, i) => (
              <li key={p.id}>
                {p.name ?? p.id} {i === 0 ? <span className="text-[0.74rem] font-semibold text-brand">Lead</span> : null}
              </li>
            ))}
            {!c.counters.length ? <li className="text-ink-3">No counter assigned.</li> : null}
          </ul>
          {c.dueAt ? <p className="mt-3 text-[0.82rem] text-ink-2">Due {timeText(c.dueAt)}</p> : null}
        </section>
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
          <h2 className="flex flex-1 items-center gap-2 text-[1.05rem] font-semibold">
            Count lines {c.blind ? <Lock size={14} className="text-ink-3" /> : null}
          </h2>
          {canCount && counting && !recountMode ? (
            <InvBtn onClick={draft} disabled={save.busy}>
              <Save size={15} /> Save progress
            </InvBtn>
          ) : null}
          {canCount && counting ? (
            <InvBtn variant="orange" onClick={send} disabled={submit.busy}>
              <Send size={15} /> {recountMode ? 'Submit recount' : 'Submit count'}
            </InvBtn>
          ) : null}
        </div>
        <Block s={lines} h="h-60" className="m-5">
          {() => <LinesTable lines={ls} qty={qty} setQty={(id, n) => setQty(s => ({...s, [id]: Math.max(0, n)}))} editable={counting && canCount} bin={bin} recount={recountMode} />}
        </Block>
        {Object.keys(submit.fieldErrors).length ? <p className="px-5 pb-4 text-[0.84rem] text-red">{Object.values(submit.fieldErrors).join(' · ')}</p> : null}
      </section>

      {dialog === 'freeze' ? <FreezeModal count={c} onClose={() => setDialog(null)} onDone={() => (setDialog(null), reload())} /> : null}
      {dialog === 'assign' ? <AssignModal count={c} onClose={() => setDialog(null)} onDone={() => (setDialog(null), reload())} /> : null}
      {dialog === 'pause' ? (
        <ReasonModal
          title="Pause the count"
          sub="Bins stay frozen; counting is locked until resume."
          primary="Pause"
          busy={act.busy}
          onClose={() => setDialog(null)}
          onSubmit={async reason => {
            const r = await act.run(key => C.pause(countId, reason, key), {success: 'Count paused', reload});
            if (r) {
              setDialog(null);
              reload();
            }
          }}
        />
      ) : null}
    </div>
  );
}

function LinesTable({lines, qty, setQty, editable, bin, recount}: {lines: CountLine[]; qty: Record<string, number>; setQty: (id: string, n: number) => void; editable: boolean; bin: string; recount: boolean}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[900px] text-left text-[0.88rem]">
        <thead className="bg-surface-2 text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">
          <tr>
            {['#', 'Bin', 'Product', 'Batch', 'Status', 'System', recount ? 'First count' : null, recount ? 'Recount' : 'Counted', 'Variance'].filter(Boolean).map(h => (
              <th key={h as string} className="px-3 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {lines.map(l => {
            const n = qty[l.id];
            const varc = l.systemQty !== null && n !== undefined ? n - l.systemQty : null;
            return (
              <tr key={l.id} className={cn(l.bin.code === bin && 'bg-orange-soft/30')}>
                <td className="px-3 py-2.5 text-ink-3">{l.lineNo}</td>
                <td className="px-3 py-2.5 font-mono">{l.bin.code ?? '—'}</td>
                <td className="px-3 py-2.5">
                  {l.product.name ?? '—'}
                  <span className="block font-mono text-[0.74rem] text-ink-3">{l.product.sku ?? ''}</span>
                </td>
                <td className="px-3 py-2.5">
                  {l.batch.batchNo ?? '—'}
                  {l.unexpected ? <span className="ml-1 rounded bg-amber-soft px-1 text-[0.7rem] text-amber">found</span> : null}
                </td>
                <td className="px-3 py-2.5">{label(l.status)}</td>
                <td className="px-3 py-2.5">{l.systemQty === null ? '—' : nf(l.systemQty)}</td>
                {recount ? <td className="px-3 py-2.5">{l.countedQty === null ? '—' : nf(l.countedQty)}</td> : null}
                <td className="px-3 py-2.5">
                  {editable ? (
                    <span className="inline-flex h-8 items-center rounded-lg border border-line">
                      <button type="button" aria-label="Decrease" onClick={() => setQty(l.id, (n ?? 0) - 1)} className="w-7">
                        −
                      </button>
                      <input inputMode="numeric" value={n ?? ''} onChange={e => setQty(l.id, Number(e.target.value.replace(/\D/g, '') || 0))} aria-label={`Counted, line ${l.lineNo}`} className="w-14 bg-transparent text-center outline-none" />
                      <button type="button" aria-label="Increase" onClick={() => setQty(l.id, (n ?? 0) + 1)} className="w-7">
                        +
                      </button>
                    </span>
                  ) : n === undefined ? (
                    '—'
                  ) : (
                    nf(n)
                  )}
                </td>
                <td className={cn('px-3 py-2.5 font-semibold', varc !== null && varc < 0 && 'text-red', varc !== null && varc > 0 && 'text-green')}>{varc === null ? '—' : sgn(varc)}</td>
              </tr>
            );
          })}
          {!lines.length ? (
            <tr>
              <td colSpan={9} className="py-10 text-center text-ink-3">
                No lines yet. Freeze the bins to take the snapshot.
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

function FreezeModal({count, onClose, onDone}: {count: CountDetail; onClose: () => void; onDone: () => void}) {
  const prev = useLoad(sig => C.freezePreview({countId: count.id}, {signal: sig}), [count.id]);
  const write = useWrite();
  const go = async () => {
    const r = await write.run(key => C.freeze(count.id, undefined, key), {success: 'Bins frozen · snapshot taken'});
    if (r) onDone();
  };
  const p = prev.data;
  return (
    <FieldModal open title={`Freeze ${count.countNo}`} sub="Locks the bins and snapshots the system quantity. Picks and put-away skip frozen bins until the count is done." primary="Freeze bins" onPrimary={go} onClose={onClose} busy={write.busy} disabled={!p || p.blockers.length > 0} error={Object.values(write.fieldErrors).join(' · ')}>
      <Block s={prev} h="h-28">
        {d => (
          <div className="grid grid-cols-2 gap-3 text-[0.88rem]">
            {(
              [
                ['Bins', d.bins],
                ['Active picks', d.activePicks],
                ['Open allocations', d.openAllocations],
                ['Open floor tasks', d.openFloorTasks],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="rounded-lg bg-surface-2 p-2.5">
                <p className="text-ink-2">{k}</p>
                <p className="text-[1.2rem] font-bold">{nf(v)}</p>
              </div>
            ))}
            {d.blockers.length ? <p className="col-span-2 text-red">{d.alreadyFrozen.length} bin(s) are already frozen by another count.</p> : null}
            <p className="col-span-2 text-[0.82rem] text-ink-2">{d.note}</p>
          </div>
        )}
      </Block>
    </FieldModal>
  );
}

function AssignModal({count, onClose, onDone}: {count: CountDetail; onClose: () => void; onDone: () => void}) {
  const [team, setTeam] = useState<string[]>(count.counters.map(p => p.id));
  const write = useWrite();
  const go = async () => {
    if (!team.length) return write.setFieldErrors({counterIds: 'Pick at least one counter.'});
    const r = await write.run(key => C.assign(count.id, {counterId: team[0], counterIds: team}, key), {success: 'Team updated'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Count team" sub="Several counters can work one count; the first is the lead. Each is notified." primary="Save team" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Counters (first = lead)" required>
        <CounterPicker value={team} onChange={setTeam} />
      </FlowField>
    </FieldModal>
  );
}

export default function CycleCountScannerPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScannerPage />
    </Suspense>
  );
}
