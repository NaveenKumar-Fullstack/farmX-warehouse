'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {Box, CheckSquare, ChevronDown, CircleAlert, Layers, Loader2, Package, PackagePlus, ShoppingBag, Trash2, Truck} from 'lucide-react';
import {FlowSteps, SampleFooter} from '@/components/inbound/InboundParts';
import {QR_FOOTER, QrHeader, QrSelect, qrBtn, qrCard} from '@/components/qr/QrParts';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {MOCK_PACK_TYPES, type HierarchyLevel, type PackType} from '@/mocks/qr.mock';
import {levelTotals, qrRepository, totalQty} from '@/repositories/qr.repository';
import {toast} from '@/store';

const STEPS = [{label: '1. QR Label Queue', href: '/qr-label/queue'}, {label: 'Label Hierarchy'}, {label: 'Generate QR'}, {label: 'Print Preview'}, {label: 'Validate Labels'}, {label: 'Completion'}] as const;
const LEVEL_TONE = ['border-[#fed7aa] bg-[#fff7ed] text-[#9a3412]', 'border-[#fde68a] bg-[#fffbeb] text-[#92400e]', 'border-[#bbf7d0] bg-[#f0fdf4] text-[#166534]', 'border-[#bfdbfe] bg-[#eff6ff] text-[#1e40af]'];
const ICON: Record<PackType, typeof Box> = {Pallet: Layers, Carton: Package, Case: Box, 'Unit (Bag)': ShoppingBag};
const plural = (t: PackType, n: number) => `${fmt(n)} ${t === 'Unit (Bag)' ? 'Unit' : t}${n === 1 ? '' : 's'}`;

function HierarchyView() {
  const router = useRouter();
  const cn0 = useSearchParams().get('cn') ?? 'CN-2026-0048';
  const res = useResource(() => qrRepository.hierarchy(cn0), [cn0]);
  const [levels, setLevels] = useState<HierarchyLevel[]>([]);
  const [open, setOpen] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState(false);
  const d = res.data;
  useEffect(() => {
    if (d) setLevels(d.levels);
  }, [d]);
  const totals = useMemo(() => levelTotals(levels), [levels]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !levels.length) return <PageSkeleton />;
  const c = d.cn;
  const qty = totalQty(c);
  const last = totals.at(-1) ?? 0;
  const dupe = new Set(levels.map(l => l.type)).size !== levels.length;
  const bad = levels.some(l => !Number.isInteger(l.perParent) || l.perParent < 1);
  const valid = !dupe && !bad && last === qty;
  const unused = MOCK_PACK_TYPES.filter(t => !levels.some(l => l.type === t));

  const setLevel = (i: number, p: Partial<HierarchyLevel>) => setLevels(ls => ls.map((l, j) => (j === i ? {...l, ...p} : l)));
  const addLevel = () => {
    const t = unused[0];
    if (!t) return toast.info('All packaging types are in use');
    // a new outer level goes before the unit level; it starts at 1 so totals stay valid
    const at = levels.findIndex(l => l.type === 'Unit (Bag)');
    setLevels(ls => {
      const next = [...ls];
      next.splice(at < 0 ? ls.length : at, 0, {type: t, perParent: 1});
      return next;
    });
  };
  const save = async () => {
    setBusy(true);
    try {
      await qrRepository.saveHierarchy(c.cn, levels);
      toast.success('Hierarchy saved', `${c.cn} · ${levels.map(l => l.type).join(' > ')}`);
      router.push('/qr-label/generate');
    } catch (e) {
      toast.error('Hierarchy not saved', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={Layers} title="Label Hierarchy" subtitle="Define packaging levels and their nesting to generate QR labels." />
      <FlowSteps steps={STEPS} current={1} />

      <div className={cn(qrCard, 'flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-4')}>
        <span className="grid size-9 place-items-center rounded-lg border border-[#fed7aa] bg-[#fff7ed] text-[#d9480f]">
          <Truck size={18} />
        </span>
        {(
          [
            ['Consignment (CN)', c.cn, true],
            ['PO No.', c.po, true],
            ['Vendor', c.vendor],
            ['Products', c.product],
            ['Total Quantity', `${fmt(qty)} ${c.uom}`],
          ] as const
        ).map(([k, v, mono]) => (
          <div key={k}>
            <p className="text-[0.76rem] text-ink-2">{k}</p>
            <p className={cn('font-semibold', mono && 'font-mono text-[0.92rem] font-medium')}>{v}</p>
          </div>
        ))}
        <span className="flex-1" />
        <button onClick={() => setProducts(true)} className={qrBtn}>
          View Products
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr] xl:items-start [&>*]:min-w-0">
        <section className={cn(qrCard, 'p-4 sm:p-5')}>
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.1rem] font-semibold">Packaging Hierarchy Configuration</h2>
              <p className="text-[0.8rem] text-ink-2">Set packaging levels, nesting and quantities for QR label generation.</p>
            </div>
            <button onClick={addLevel} disabled={!unused.length} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line px-3 text-[0.82rem] font-medium hover:border-[#d9480f] disabled:opacity-40">
              <PackagePlus size={15} /> Add Level
            </button>
          </div>
          <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[600px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-4 py-3 pl-12">Level</th>
                  <th className="px-3 py-3">Packaging Type</th>
                  <th className="px-3 py-3">Quantity (Per Parent)</th>
                  <th className="px-3 py-3">Total Qty</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {levels.map((l, i) => {
                  const Icon = ICON[l.type];
                  const hidden = levels.slice(0, i).some((_, j) => open[j] === false);
                  if (hidden) return null;
                  return (
                    <tr key={`${l.type}-${i}`}>
                      <td className="px-4 py-3.5">
                        <span className="flex items-center gap-2" style={{paddingLeft: i * 20}}>
                          {i < levels.length - 1 ? (
                            <button onClick={() => setOpen(o => ({...o, [i]: o[i] === false}))} aria-label={open[i] === false ? `Expand ${l.type}` : `Collapse ${l.type}`} aria-expanded={open[i] !== false} className="text-ink-2">
                              <ChevronDown size={16} className={cn('transition', open[i] === false && '-rotate-90')} />
                            </button>
                          ) : (
                            <span className="w-4" />
                          )}
                          <span className={cn('grid size-8 place-items-center rounded-md border', LEVEL_TONE[i % 4])}>
                            <Icon size={15} />
                          </span>
                          <span>
                            <span className="block font-semibold whitespace-nowrap">
                              {l.type.replace(' (Bag)', '')} (L{i + 1})
                            </span>
                            <span className="text-[0.76rem] text-ink-2">{i === 0 ? 'Top level' : `Inside ${levels[i - 1]!.type.replace(' (Bag)', '')}`}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <QrSelect label={`Level ${i + 1} packaging type`} value={l.type} onChange={v => setLevel(i, {type: v as PackType})} options={MOCK_PACK_TYPES.filter(t => t === l.type || !levels.some(x => x.type === t))} className="w-36" />
                      </td>
                      <td className="px-3 py-3.5">
                        <input
                          value={l.perParent || ''}
                          onChange={e => setLevel(i, {perParent: Math.floor(Number(e.target.value.replace(/\D/g, '')) || 0)})}
                          inputMode="numeric"
                          aria-label={`${l.type} quantity per parent`}
                          className={cn('h-9 w-20 rounded-md border bg-surface text-center outline-none focus:border-[#d9480f]', l.perParent < 1 ? 'border-red' : 'border-line')}
                        />
                      </td>
                      <td className="px-3 py-3.5 font-semibold">{plural(l.type, totals[i] ?? 0)}</td>
                      <td className="pr-3">
                        {levels.length > 1 ? (
                          <button onClick={() => setLevels(ls => ls.filter((_, j) => j !== i))} aria-label={`Remove ${l.type} level`} className="grid size-8 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red">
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
          <div role="status" className={cn('mt-4 flex items-start gap-3 rounded-xl border px-4 py-3', valid ? 'border-[#bbf7d0] bg-[#f0fdf4] dark:border-green/30 dark:bg-green-soft' : 'border-red/30 bg-red-soft')}>
            {valid ? <CheckSquare size={19} className="mt-0.5 text-green" /> : <CircleAlert size={19} className="mt-0.5 text-red" />}
            <span>
              <span className={cn('block font-semibold', valid ? 'text-[#166534] dark:text-green' : 'text-red')}>{valid ? 'Hierarchy Valid' : 'Hierarchy needs attention'}</span>
              <span className={cn('text-[0.82rem]', valid ? 'text-[#166534] dark:text-green' : 'text-red')}>
                {dupe
                  ? 'Each packaging type can be used once.'
                  : bad
                    ? 'Every level needs a whole quantity of at least 1.'
                    : `${levels.map(l => plural(l.type, l.perParent)).join(' × ')} = ${plural('Unit (Bag)', last)} ${valid ? '(matches consignment quantity)' : `(consignment has ${fmt(qty)})`}`}
              </span>
            </span>
          </div>
        </section>

        <section className={cn(qrCard, 'p-4 sm:p-5')}>
          <h2 className="text-[1.1rem] font-semibold">Hierarchy Preview</h2>
          <div className="mt-4 space-y-3 rounded-xl border border-line bg-surface-2/60 p-4">
            {levels.map((l, i) => (
              <div key={`${l.type}-p-${i}`}>
                {i > 0 ? <span className="mx-auto mb-3 block h-5 w-px bg-line-strong" /> : null}
                {i === 0 ? (
                  <div className={cn('mx-auto w-24 rounded-xl border-2 px-2 py-2.5 text-center', 'border-[#ea580c] bg-surface text-ink')}>
                    <p className="text-[0.86rem] font-semibold">{l.type.replace(' (Bag)', '')}</p>
                    <p className="font-mono text-[0.76rem] text-ink-2">({fmt(l.perParent)})</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1].map(k => (
                      <div key={k} className={cn('rounded-xl border px-2 py-2.5 text-center', LEVEL_TONE[i % 4])}>
                        <p className="text-[0.8rem] font-semibold">{l.type.replace(' (Bag)', '')}</p>
                        <p className="text-[0.74rem]">({fmt(l.perParent)})</p>
                      </div>
                    ))}
                    <div className="rounded-xl border border-line bg-surface px-2 py-2.5 text-center text-[0.74rem] text-ink-2">
                      …<br />
                      (Total {fmt(totals[i] ?? 0)})
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-5 text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase">Summary</p>
          <div className="mt-2 grid gap-2" style={{gridTemplateColumns: `repeat(${Math.min(levels.length, 4)}, minmax(0,1fr))`}}>
            {levels.map((l, i) => (
              <div key={`${l.type}-s-${i}`} className={cn('rounded-xl border px-2 py-3 text-center', LEVEL_TONE[i % 4])}>
                <p className="text-[1.25rem] font-semibold text-ink">{fmt(totals[i] ?? 0)}</p>
                <p className="text-[0.78rem] text-ink-2">{plural(l.type, totals[i] ?? 0).split(' ')[1]}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <button onClick={() => router.push('/qr-label/queue')} className={qrBtn}>
          Back
        </button>
        <button onClick={save} disabled={busy || !valid} className="inline-flex h-11 items-center gap-2 rounded-lg bg-gradient-to-r from-[#f97316] to-[#ea2a0c] px-6 font-semibold text-white shadow-[0_10px_22px_-12px_#ea2a0c] transition hover:brightness-105 disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : null} Save &amp; Continue
        </button>
      </div>
      <SampleFooter text={QR_FOOTER} />

      <Modal open={products} onClose={() => setProducts(false)} label={`${c.cn} products`} className="max-w-[560px]">
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <h2 className="flex-1 text-[1.1rem] font-semibold">
            {c.cn} · {c.products.length} product{c.products.length > 1 ? 's' : ''}
          </h2>
          <ModalClose onClick={() => setProducts(false)} />
        </div>
        <ul className="divide-y divide-line px-5 py-2">
          {c.products.map(p => (
            <li key={p.sku} className="flex items-center gap-3 py-3 text-[0.92rem]">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{p.name}</span>
                <span className="font-mono text-[0.78rem] text-ink-2">{p.sku}</span>
              </span>
              <b>
                {fmt(p.qty)} {c.uom}
              </b>
            </li>
          ))}
          <li className="flex justify-between py-3 font-semibold">
            <span>Total</span>
            <span>
              {fmt(qty)} {c.uom}
            </span>
          </li>
        </ul>
      </Modal>
    </div>
  );
}

/** Figma W7.02 "Label Hierarchy". */
export default function HierarchyPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HierarchyView />
    </Suspense>
  );
}
