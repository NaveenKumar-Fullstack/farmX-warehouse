'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {Box, CircleAlert, CheckSquare, Layers, Loader2, Lock, Package, PackagePlus, ShoppingBag, Trash2, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowSteps} from '@/components/inbound/InboundParts';
import {QrHeader, QrSelect, QrTabs, qrBtn, qrCard} from '@/components/qr/QrParts';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {LEVELS, qrRepository as Q, type Consignment, type Level, type LevelSpec} from '@/repositories/qr.repository';
import {useCan} from '@/store/shell';

const STEPS = [{label: '1. QR Label Queue', href: '/qr-label/queue'}, {label: 'Label Hierarchy'}, {label: 'Generate QR'}, {label: 'Print Preview'}, {label: 'Validate Labels'}, {label: 'Complete'}];
const LEVEL_TONE = ['border-[#fed7aa] bg-[#fff7ed] text-[#9a3412]', 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]', 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]', 'border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]'];
const ICON: Record<Level, typeof Box> = {PALLET: Layers, CARTON: Package, CASE: Box, UNIT: ShoppingBag};
const name = (l: Level) => l.charAt(0) + l.slice(1).toLowerCase();
const DEFAULT: LevelSpec[] = [{level: 'UNIT', qtyPerParent: null}];

/** Labels per level: UNIT = line qty; each parent holds `qtyPerParent` of the level below (last parent may be partial). */
function counts(levels: LevelSpec[], qty: number): number[] {
  const out = new Array<number>(levels.length).fill(0);
  let below = qty;
  for (let i = levels.length - 1; i >= 0; i--) {
    out[i] = i === levels.length - 1 ? qty : Math.ceil(below / Math.max(1, levels[i + 1]!.qtyPerParent ?? 1));
    below = out[i]!;
  }
  return out;
}

function problem(levels: LevelSpec[]): string | null {
  if (!levels.length || levels.at(-1)!.level !== 'UNIT') return 'The last level must be Unit.';
  if (new Set(levels.map(l => l.level)).size !== levels.length) return 'Each level can be used once.';
  const order = levels.map(l => LEVELS.indexOf(l.level));
  if (order.some((v, i) => i > 0 && v <= order[i - 1]!)) return 'Levels go from the outside in: Pallet → Carton → Case → Unit.';
  if (levels.slice(1).some(l => !l.qtyPerParent || l.qtyPerParent < 1)) return 'Every inner level needs a whole quantity per parent of at least 1.';
  return null;
}

function HierarchyView() {
  const router = useRouter();
  const receiptId = useSearchParams().get('receiptId');
  const can = useCan();
  const [tick, setTick] = useState(0);
  const res = useLoad(sig => (receiptId ? Q.consignment(receiptId, {signal: sig}) : Promise.resolve(null)), [receiptId, tick]);
  const [draft, setDraft] = useState<Record<number, LevelSpec[]>>({});
  const [lineNo, setLineNo] = useState<number | null>(null);
  const write = useWrite();
  const c = res.data;
  useEffect(() => {
    if (!c) return;
    setDraft(Object.fromEntries(c.lines.map(l => [l.lineNo, l.levels.length ? l.levels : DEFAULT])));
    setLineNo(n => n ?? c.lines[0]?.lineNo ?? null);
  }, [c]);

  if (!receiptId) return <p className={cn(qrCard, 'p-8 text-center text-ink-3')}>Open a consignment from the QR Label Queue.</p>;
  return (
    <div className="rise space-y-5">
      <QrHeader icon={Layers} title="Label Hierarchy" subtitle="Define packaging levels and their nesting for each consignment line." />
      <FlowSteps steps={STEPS} current={1} />
      <Block s={res} h="h-80">
        {d => (d ? <Editor c={d} draft={draft} setDraft={setDraft} lineNo={lineNo} setLineNo={setLineNo} canEdit={can('labels.manage')} write={write} onSaved={() => router.push(`/qr-label/generate?receiptId=${d.receiptId}`)} reload={() => setTick(t => t + 1)} /> : null)}
      </Block>
    </div>
  );
}

function Editor({
  c,
  draft,
  setDraft,
  lineNo,
  setLineNo,
  canEdit,
  write,
  onSaved,
  reload,
}: {
  c: Consignment;
  draft: Record<number, LevelSpec[]>;
  setDraft: (f: (d: Record<number, LevelSpec[]>) => Record<number, LevelSpec[]>) => void;
  lineNo: number | null;
  setLineNo: (n: number) => void;
  canEdit: boolean;
  write: ReturnType<typeof useWrite>;
  onSaved: () => void;
  reload: () => void;
}) {
  const router = useRouter();
  const line = c.lines.find(l => l.lineNo === lineNo) ?? c.lines[0];
  const levels = (line && draft[line.lineNo]) ?? DEFAULT;
  const fixed = !!line?.job && line.job.status !== 'CANCELLED';
  const editable = canEdit && !fixed;
  const totals = useMemo(() => counts(levels, line?.qty ?? 0), [levels, line?.qty]);
  const open = c.lines.filter(l => !l.job || l.job.status === 'CANCELLED');
  const issues = open.map(l => ({lineNo: l.lineNo, msg: problem(draft[l.lineNo] ?? DEFAULT)})).filter(x => x.msg);
  const msg = problem(levels);
  const unused = LEVELS.filter(t => !levels.some(l => l.level === t));
  if (!line) return <p className={cn(qrCard, 'p-8 text-center text-ink-3')}>This consignment has no lines.</p>;

  const set = (next: LevelSpec[]) => setDraft(d => ({...d, [line.lineNo]: next.map((l, i) => (i === 0 ? {...l, qtyPerParent: null} : l))}));
  const addLevel = () => {
    const t = unused.find(u => LEVELS.indexOf(u) < LEVELS.indexOf(levels[0]!.level)) ?? unused[0];
    if (!t) return;
    const next = [...levels, {level: t, qtyPerParent: 1}].sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level));
    set(next);
  };
  const save = async () => {
    const r = await write.run(
      key =>
        Q.saveHierarchy(
          c.receiptId,
          {expectedVersion: c.version, lines: open.map(l => ({lineNo: l.lineNo, levels: (draft[l.lineNo] ?? DEFAULT).map((x, i) => (i === 0 ? {level: x.level, qtyPerParent: null} : x))}))},
          key,
        ),
      {success: 'Hierarchy saved', reload},
    );
    if (r) onSaved();
  };

  return (
    <div className="space-y-5">
      <div className={cn(qrCard, 'flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-4')}>
        <span className="grid size-9 place-items-center rounded-lg border border-[#fed7aa] bg-[#fff7ed] text-[#d9480f]">
          <Truck size={18} />
        </span>
        {(
          [
            ['Consignment (CN)', c.cnNo, true],
            ['PO No.', c.poNo ?? '—', true],
            ['Vendor', c.vendor?.name ?? '—'],
            ['Products', nf(c.productCount)],
            ['Total Quantity', nf(c.totalQty)],
          ] as const
        ).map(([k, v, mono]) => (
          <div key={k}>
            <p className="text-[0.76rem] text-ink-2">{k}</p>
            <p className={cn('font-semibold', mono && 'font-mono text-[0.92rem] font-medium')}>{v}</p>
          </div>
        ))}
      </div>

      {c.lines.length > 1 ? <QrTabs tabs={c.lines.map(l => ({id: String(l.lineNo), label: `${l.lineNo}. ${l.sku ?? l.name ?? 'Line'}`}))} value={String(line.lineNo)} onChange={v => setLineNo(Number(v))} /> : null}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr] xl:items-start [&>*]:min-w-0">
        <section className={cn(qrCard, 'p-4 sm:p-5')}>
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.1rem] font-semibold">
                {line.name ?? line.sku ?? 'Line'} <span className="font-mono text-[0.82rem] font-normal text-ink-2">· batch {line.batchNo ?? '—'} · {nf(line.qty)} {line.uom ?? ''}</span>
              </h2>
              <p className="text-[0.8rem] text-ink-2">Levels from the outside in. Quantity = how many fit in one parent above.</p>
            </div>
            {editable ? (
              <button onClick={addLevel} disabled={!unused.length} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[0.82rem] font-medium hover:border-[#d9480f] disabled:opacity-40">
                <PackagePlus size={15} /> Add Level
              </button>
            ) : null}
          </div>
          {fixed ? (
            <p className="mt-3 flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-[0.84rem] text-ink-2">
              <Lock size={14} /> Labels exist for this line ({line.job!.jobNo}); the hierarchy is fixed.
            </p>
          ) : null}
          <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-3 py-3">Packaging Type</th>
                  <th className="px-3 py-3">Qty per Parent</th>
                  <th className="px-3 py-3">Labels</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {levels.map((l, i) => {
                  const Icon = ICON[l.level];
                  return (
                    <tr key={l.level}>
                      <td className="px-4 py-3.5">
                        <span className="flex items-center gap-2" style={{paddingLeft: i * 16}}>
                          <span className={cn('grid size-8 place-items-center rounded-md border', LEVEL_TONE[i % 4])}>
                            <Icon size={15} />
                          </span>
                          <span>
                            <span className="block font-semibold whitespace-nowrap">
                              {name(l.level)} (L{i + 1})
                            </span>
                            <span className="text-[0.76rem] text-ink-2">{i === 0 ? 'Top level' : `Inside ${name(levels[i - 1]!.level)}`}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        {editable && l.level !== 'UNIT' ? (
                          <QrSelect label={`Level ${i + 1} type`} value={l.level} onChange={v => set(levels.map((x, j) => (j === i ? {...x, level: v as Level} : x)))} options={LEVELS.filter(t => t !== 'UNIT' && (t === l.level || !levels.some(x => x.level === t))).map(t => ({value: t, label: name(t)}))} />
                        ) : (
                          name(l.level)
                        )}
                      </td>
                      <td className="px-3 py-3.5">
                        {i === 0 ? (
                          <span className="text-ink-3">—</span>
                        ) : editable ? (
                          <input
                            value={l.qtyPerParent ?? ''}
                            onChange={e => set(levels.map((x, j) => (j === i ? {...x, qtyPerParent: Math.floor(Number(e.target.value.replace(/\D/g, '')) || 0)} : x)))}
                            inputMode="numeric"
                            aria-label={`${name(l.level)} per ${name(levels[i - 1]!.level)}`}
                            className={cn('h-9 w-20 rounded-md border bg-surface text-center outline-none focus:border-[#d9480f]', !l.qtyPerParent ? 'border-red' : 'border-line')}
                          />
                        ) : (
                          nf(l.qtyPerParent)
                        )}
                      </td>
                      <td className="px-3 py-3.5 font-semibold">{nf(totals[i])}</td>
                      <td className="pr-3">
                        {editable && l.level !== 'UNIT' ? (
                          <button onClick={() => set(levels.filter((_, j) => j !== i))} aria-label={`Remove ${name(l.level)} level`} className="grid size-8 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red">
                            <Trash2 size={15} />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div role="status" className={cn('mt-4 flex items-start gap-3 rounded-xl border px-4 py-3', !msg ? 'border-[#bbf7d0] bg-[#f0fdf4] dark:border-green/30 dark:bg-green-soft' : 'border-red/30 bg-red-soft')}>
            {!msg ? <CheckSquare size={19} className="mt-0.5 text-green" /> : <CircleAlert size={19} className="mt-0.5 text-red" />}
            <span className={cn('text-[0.86rem]', !msg ? 'text-[#166534] dark:text-green' : 'text-red')}>
              {msg ?? `${levels.map((l, i) => `${nf(totals[i])} ${name(l.level)}`).join(' · ')} — ${nf(totals.reduce((a, b) => a + b, 0))} labels (the last parent may be partial)`}
            </span>
          </div>
          {write.fieldErrors.lines ? <p className="mt-2 text-[0.84rem] text-red">{write.fieldErrors.lines}</p> : null}
        </section>

        <section className={cn(qrCard, 'p-4 sm:p-5')}>
          <h2 className="text-[1.1rem] font-semibold">Summary</h2>
          <div className="mt-3 grid gap-2" style={{gridTemplateColumns: `repeat(${Math.min(levels.length, 4)}, minmax(0,1fr))`}}>
            {levels.map((l, i) => (
              <div key={l.level} className={cn('rounded-xl border px-2 py-3 text-center', LEVEL_TONE[i % 4])}>
                <p className="text-[1.25rem] font-semibold text-ink">{nf(totals[i])}</p>
                <p className="text-[0.78rem] text-ink-2">{name(l.level)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[0.8rem] text-ink-3">Exact counts are confirmed on the Generate step.</p>
          {issues.length ? (
            <ul className="mt-4 space-y-1 text-[0.82rem] text-red">
              {issues.map(x => (
                <li key={x.lineNo}>
                  Line {x.lineNo}: {x.msg}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <button onClick={() => router.push('/qr-label/queue')} className={qrBtn}>
          Back
        </button>
        {canEdit && open.length ? (
          <button onClick={save} disabled={write.busy || issues.length > 0} className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-[#f97316] to-[#ea2a0c] px-6 font-semibold text-white disabled:opacity-50">
            {write.busy ? <Loader2 size={16} className="animate-spin" /> : null} Save &amp; Continue
          </button>
        ) : (
          <button onClick={onSaved} className={qrBtn}>
            Continue to Generate
          </button>
        )}
      </div>
    </div>
  );
}

/** Figma W7.02 "Label Hierarchy" on labels/consignments/:receiptId (+ PUT …/hierarchy). */
export default function HierarchyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HierarchyView />
    </Suspense>
  );
}
