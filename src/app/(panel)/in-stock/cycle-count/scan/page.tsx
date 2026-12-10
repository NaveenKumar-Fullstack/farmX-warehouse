'use client';
import {useMemo, useRef, useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, Barcode, Box, CheckCircle2, ChevronLeft, ClipboardCheck, ClipboardList, Clock, Copy, CornerDownLeft, Download, Eye, Filter, Home, Loader2, MapPin, Minus, Package, Pencil, Plus, RefreshCw, Save, ScanLine, Scale, Trash2} from 'lucide-react';
import {InvBtn, InvCrumbs, Pill} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, getScanSession, saveScanCounts, type ScanItem} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';

const sgn = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : '0');

/** Hand-held barcode scanner illustration. */
function ScannerGun() {
  return (
    <svg viewBox="0 0 120 130" className="h-32 w-28" aria-hidden>
      <path d="M48 62 L68 62 L60 118 Q58 126 50 124 L40 121 Q34 119 36 112 Z" fill="#3b4250" />
      <rect x="14" y="20" width="82" height="46" rx="14" fill="#ff7a2f" />
      <rect x="14" y="20" width="40" height="46" rx="14" fill="#ff8f4f" />
      <rect x="86" y="22" width="22" height="42" rx="8" fill="#3b4250" />
      <rect x="104" y="30" width="6" height="26" rx="3" fill="#ff5a14" />
      <rect x="50" y="64" width="10" height="16" rx="4" fill="#2b313c" />
    </svg>
  );
}

export default function CycleCountScanner() {
  const router = useRouter();
  const res = useResource(getScanSession);
  const d = res.data;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [binIdx, setBinIdx] = useState<number | null>(null);
  const [binsDone, setBinsDone] = useState(0);
  const [last, setLast] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [varOnly, setVarOnly] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [view, setView] = useState<ScanItem | null>(null);
  const [busy, setBusy] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const items = useMemo(() => (d?.items ?? []).filter(i => !removed.has(i.id)).map(i => ({...i, counted: counts[i.id] ?? i.counted})), [d, counts, removed]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const bi = binIdx ?? d.binIndex;
  const bin = d.bins[bi]!;
  const nextBin = d.bins[bi + 1];
  const [wh, zone, rack, binCode] = bin.split(' > ');
  const fresh = bi !== 0;
  const counted = (fresh ? 0 : d.otherCounted) + items.reduce((s, i) => s + i.counted, 0);
  const system = (fresh ? 0 : d.otherSystem) + items.reduce((s, i) => s + i.system, 0);
  const variance = counted - system;
  const binItemsDone = fresh ? items.filter(i => i.counted > 0).length : d.binItems;
  const binTotal = fresh ? items.length : d.binTotal;
  const binPct = (binItemsDone / binTotal) * 100;
  const done = d.binsDone + binsDone;
  const itemsCounted = d.itemsCounted + binsDone * 48;
  const overall = ((itemsCounted / d.itemsTotal) * 100).toFixed(1);
  const lastItem = items.find(i => i.id === last) ?? (fresh ? null : items[0]!);
  const shown = items.filter(i => (!varOnly || i.counted !== i.system) && `${i.name} ${i.sku}`.toLowerCase().includes(q.toLowerCase()));

  const setCount = (id: string, v: number) => setCounts(c => ({...c, [id]: Math.max(0, Math.round(v) || 0)}));
  const submitCode = () => {
    const c = code.trim().toUpperCase();
    if (!c) return codeRef.current?.focus();
    const hit = items.find(i => i.sku === c);
    if (!hit) {
      toast.error('Unknown code', `“${code.trim()}” is not expected in bin ${binCode}.`);
      return;
    }
    setCount(hit.id, hit.counted + 1);
    setLast(hit.id);
    setCode('');
    toast.success('Scanned', `${hit.name} · counted ${fmt(hit.counted + 1)} ${hit.uom}`);
  };
  const save = async (andNext?: boolean) => {
    setBusy(true);
    try {
      await saveScanCounts(Object.fromEntries(items.map(i => [i.id, i.counted])), andNext ? bi + 1 : undefined);
      if (andNext && nextBin) {
        setBinIdx(bi + 1);
        setBinsDone(b => b + 1);
        setCounts(Object.fromEntries(items.map(i => [i.id, 0])));
        setLast(null);
        setSel(new Set());
        toast.success(`Bin ${binCode} saved`, `Moved to ${nextBin}.`);
      } else toast.success('Count saved', `${items.length} lines in ${bin} saved.`);
    } catch (e) {
      toast.error('Save failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const recount = () => {
    const ids = sel.size ? [...sel] : items.map(i => i.id);
    setCounts(c => ({...c, ...Object.fromEntries(ids.map(id => [id, 0]))}));
    toast.info('Recount started', `${ids.length} line(s) reset to 0 — scan again.`);
    codeRef.current?.focus();
  };
  const exportCsv = () => {
    downloadCsv(`cycle-count-${d.cycle}-${binCode}.csv`, [['#', 'Item', 'SKU', 'UOM', 'System Qty', 'Counted Qty', 'Variance', 'Status'], ...shown.map((i, n) => [n + 1, i.name, i.sku, i.uom, i.system, i.counted, i.counted - i.system, i.counted === i.system ? 'Matched' : 'Variance'])]);
    toast.success('Exported', `${shown.length} counted items.`);
  };

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Cycle Count', href: '/in-stock/cycle-count'}, {label: 'Cycle Count Scanner'}]} />
      <div className="flex flex-wrap items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand"><ScanLine size={22} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Cycle Count Scanner</h1>
          <p className="mt-1 text-[0.9rem] text-ink-2">Execute cycle count by scanning item barcode or QR code, verify quantity, and record variances.</p>
        </div>
        <span className="rounded-xl border border-line bg-surface px-4 py-2 text-[0.86rem] font-semibold shadow-card">Cycle Count: {d.cycle}</span>
        <Pill tone="orange" dot className="border border-[#f6c8a5] px-3.5 py-2.5 text-[0.84rem]">In Progress</Pill>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-4 rounded-[18px] border border-line bg-surface p-4 shadow-card">
          <span className="grid size-11 place-items-center rounded-xl bg-orange-soft text-brand"><ClipboardCheck size={18} /></span>
          <div className="flex-1">
            <p className="text-[0.8rem] text-ink-2">Bin Progress</p>
            <p className="text-[1.3rem] font-bold">{binItemsDone} / {binTotal} <span className="text-[0.8rem] font-normal text-ink-2">Items</span></p>
            <div className="mt-1 flex items-center gap-2">
              <span className="h-1.5 flex-1 rounded-full bg-grey-soft"><span className="block h-full rounded-full bg-brand" style={{width: `${binPct}%`}} /></span>
              <span className="text-[0.74rem] text-ink-2">{binPct.toFixed(1)}%</span>
            </div>
          </div>
        </div>
        {[
          {k: 'Counted Qty', v: fmt(counted), icon: Box, tone: 'bg-orange-soft text-brand', cls: ''},
          {k: 'System Qty', v: fmt(system), icon: Scale, tone: 'bg-orange-soft text-brand', cls: ''},
          {k: 'Variance', v: sgn(variance), icon: AlertTriangle, tone: 'bg-red-soft text-red', cls: variance ? 'text-red' : 'text-green'},
        ].map(x => (
          <div key={x.k} className="flex items-center gap-4 rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <span className={cn('grid size-11 place-items-center rounded-xl', x.tone)}><x.icon size={18} /></span>
            <div>
              <p className="text-[0.8rem] text-ink-2">{x.k}</p>
              <p className={cn('text-[1.3rem] font-bold', x.cls)}>{x.v} <span className="text-[0.8rem] font-normal text-ink-2">Units</span></p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[1.9fr_1fr_1fr]">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card lg:col-span-2 xl:col-span-1">
          <div className="flex flex-wrap items-center justify-center gap-6">
            <ScannerGun />
            <div className="min-w-[240px] flex-1 text-center">
              <button type="button" onClick={() => codeRef.current?.focus()} className="relative w-full rounded-2xl border-2 border-dashed border-brand/70 bg-[#fffaf5] px-6 py-5 dark:bg-orange-soft">
                {['top-2 left-2 border-t-2 border-l-2', 'top-2 right-2 border-t-2 border-r-2', 'bottom-2 left-2 border-b-2 border-l-2', 'bottom-2 right-2 border-b-2 border-r-2'].map(c => <span key={c} className={cn('absolute size-4 border-brand', c)} />)}
                <Barcode size={52} className="mx-auto text-ink" strokeWidth={1.4} />
                <span className="mt-1 block font-semibold">Scan Barcode or QR Code</span>
              </button>
              <p className="mt-3 text-[0.78rem] text-ink-2">Scan an item to add it to the count</p>
              <p className="text-[0.74rem] text-ink-3">or</p>
            </div>
          </div>
          <label className="mt-3 flex h-11 items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 focus-within:border-brand">
            <span className="h-2.5 w-3.5 rounded-sm bg-brand" />
            <input ref={codeRef} value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && submitCode()} placeholder="Enter or paste item code (SKU / Barcode / QR)" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
            <button type="button" aria-label="Submit code" onClick={submitCode} className="grid size-7 place-items-center rounded-md border border-line bg-surface hover:border-brand"><CornerDownLeft size={13} /></button>
          </label>
        </section>

        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <p className="flex items-center gap-2 font-semibold"><MapPin size={15} className="text-brand" /> Current Bin</p>
          <p className="mt-3 rounded-xl border border-[#f6d2b3] bg-orange-soft px-3 py-2 text-center font-bold text-brand">{bin}</p>
          <dl className="mt-3 space-y-2 text-[0.84rem]">
            {[
              ['Warehouse', `${wh} (Main)`],
              ['Zone', zone],
              ['Rack', rack],
              ['Bin', binCode],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between"><dt className="text-ink-2">{k}</dt><dd className="font-semibold">{v}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2"><dt className="text-ink-2">Bin Type</dt><dd className="flex items-center gap-1.5 font-semibold"><Package size={13} />{d.binMeta.type}</dd></div>
          </dl>
        </section>

        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <p className="flex items-center gap-2 font-semibold"><Home size={15} className="text-brand" /> Cycle Count Progress</p>
          <div className="mt-3 flex justify-between text-[0.84rem]"><span>Overall Progress</span><b className="text-brand">{overall}%</b></div>
          <div className="mt-2 h-1.5 rounded-full bg-grey-soft"><div className="h-full rounded-full bg-brand" style={{width: `${overall}%`}} /></div>
          <dl className="mt-8 space-y-2.5 border-t border-line pt-3 text-[0.82rem]">
            <div className="flex items-center gap-2"><Box size={13} className="text-brand" /><dt className="flex-1 text-ink-2">Bins Completed</dt><dd className="font-semibold">{done} / {d.binsTotal}</dd></div>
            <div className="flex items-center gap-2"><CheckCircle2 size={13} className="text-brand" /><dt className="flex-1 text-ink-2">Items Counted</dt><dd className="font-semibold">{fmt(itemsCounted)} / {fmt(d.itemsTotal)}</dd></div>
            <div className="flex items-center gap-2"><Clock size={13} className="text-brand" /><dt className="flex-1 text-ink-2">Est. Time Remaining</dt><dd className="font-semibold">≈ {Math.max(2, 28 - binsDone * 4)} min</dd></div>
          </dl>
        </section>
      </div>

      <section className="flex flex-wrap items-center gap-5 rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <span className="flex items-center gap-2 text-[0.86rem] text-ink-2"><CheckCircle2 size={15} className="text-brand" /> Last Scanned</span>
        {lastItem ? (
          <>
            <span className="flex flex-1 items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-surface-2 text-2xl">{lastItem.emoji}</span>
              <span><span className="block font-semibold">{lastItem.name}</span><span className="text-[0.76rem] text-ink-2">SKU: {lastItem.sku}</span></span>
            </span>
            <span>
              <span className="flex items-center gap-1.5 text-[0.74rem] text-ink-2"><Barcode size={13} className="text-brand" /> Scanned Code</span>
              <button type="button" onClick={() => (navigator.clipboard?.writeText(lastItem.sku), toast.info('Copied', lastItem.sku))} className="mt-1 inline-flex items-center gap-2 rounded-lg bg-orange-soft px-3 py-1 text-[0.86rem] font-bold text-brand">
                {lastItem.sku} <Copy size={12} />
              </button>
            </span>
            <span><span className="block text-[0.74rem] text-ink-2">Counted (Current)</span><b>{fmt(lastItem.counted)}</b> <span className="text-[0.76rem] text-ink-2">{lastItem.uom}</span></span>
            <span><span className="block text-[0.74rem] text-ink-2">System Qty</span><b>{fmt(lastItem.system)}</b> <span className="text-[0.76rem] text-ink-2">{lastItem.uom}</span></span>
            <span>
              <span className="flex items-center gap-1 text-[0.74rem] text-ink-2"><AlertTriangle size={12} className="text-brand" /> Variance</span>
              <b className={cn('text-[1.05rem]', lastItem.counted !== lastItem.system ? 'text-red' : 'text-green')}>{sgn(lastItem.counted - lastItem.system)} {lastItem.uom}</b>
            </span>
          </>
        ) : (
          <span className="flex-1 text-[0.86rem] text-ink-3">Nothing scanned in this bin yet — scan or enter an item code above.</span>
        )}
      </section>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 p-4">
          <h2 className="flex flex-1 items-center gap-2 text-[1.05rem] font-semibold">
            <ClipboardList size={17} className="text-brand" /> Counted Items in Bin <span className="font-normal text-ink-2">({bin})</span>
          </h2>
          <Pill tone="orange">{fresh ? items.length : d.binItems} Items</Pill>
          <label className="flex cursor-pointer items-center gap-2 text-[0.84rem]">
            Show Variances Only
            <button type="button" role="switch" aria-checked={varOnly} onClick={() => setVarOnly(v => !v)} className={cn('relative h-5 w-9 rounded-full transition', varOnly ? 'bg-brand' : 'bg-line-strong')}>
              <span className={cn('absolute top-0.5 size-4 rounded-full bg-white transition-all', varOnly ? 'left-[18px]' : 'left-0.5')} />
            </button>
          </label>
          <InvBtn className="h-9" onClick={exportCsv}><Download size={14} /> Export</InvBtn>
          <button type="button" aria-label="Filter" aria-pressed={filterOpen} onClick={() => setFilterOpen(f => !f)} className={cn('grid size-9 place-items-center rounded-xl border', filterOpen ? 'border-brand text-brand' : 'border-line')}><Filter size={15} /></button>
          {filterOpen ? <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Filter item or SKU…" className="h-9 w-full rounded-xl border border-line bg-surface px-3 text-[0.84rem] outline-none focus:border-brand sm:w-56" /> : null}
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-[0.86rem]">
            <thead className="border-y border-line bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-4 py-3"><input type="checkbox" aria-label="Select all" className="size-4 accent-brand" checked={shown.length > 0 && shown.every(i => sel.has(i.id))} onChange={e => setSel(new Set(e.target.checked ? shown.map(i => i.id) : []))} /></th>
                <th className="px-2 py-3">#</th>
                <th className="px-3 py-3">Item / SKU</th>
                <th className="px-3 py-3">Scanned Code</th>
                <th className="px-3 py-3">UOM</th>
                <th className="px-3 py-3 text-right">System Qty</th>
                <th className="px-3 py-3 text-center">Counted Qty</th>
                <th className="px-3 py-3 text-center">Variance</th>
                <th className="px-3 py-3 text-center">Status</th>
                <th className="px-3 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {shown.map((i, n) => {
                const v = i.counted - i.system;
                return (
                  <tr key={i.id} className={cn(i.id === last && 'bg-orange-soft/40')}>
                    <td className="px-4 py-3"><input type="checkbox" aria-label={`Select ${i.name}`} className="size-4 accent-brand" checked={sel.has(i.id)} onChange={() => setSel(s => (s.has(i.id) ? (s.delete(i.id), new Set(s)) : new Set(s.add(i.id))))} /></td>
                    <td className="px-2 py-3 text-ink-2">{n + 1}</td>
                    <td className="px-3 py-3">
                      <span className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-surface-2 text-xl">{i.emoji}</span>
                        <span><span className="block font-semibold">{i.name}</span><span className="text-[0.74rem] text-ink-2">SKU: {i.sku}</span></span>
                      </span>
                    </td>
                    <td className="px-3 py-3"><span className="inline-flex items-center gap-2 rounded-lg border border-line px-2.5 py-1 text-[0.8rem] font-medium"><Barcode size={13} className="text-brand" />{i.sku}</span></td>
                    <td className="px-3 py-3">{i.uom}</td>
                    <td className="px-3 py-3 text-right">{fmt(i.system)}</td>
                    <td className="px-3 py-3">
                      <div className="mx-auto flex h-8 w-[110px] items-center rounded-lg border border-line">
                        <button type="button" aria-label="Decrease" onClick={() => setCount(i.id, i.counted - 1)} className="grid h-full w-7 place-items-center text-ink-2 hover:text-brand"><Minus size={12} /></button>
                        <input ref={el => {
                          inputs.current[i.id] = el;
                        }} aria-label={`Counted ${i.name}`} inputMode="numeric" value={fmt(i.counted)} onChange={e => setCount(i.id, Number(e.target.value.replace(/\D/g, '')))} className="w-0 min-w-0 flex-1 border-x border-line bg-transparent text-center font-semibold outline-none" />
                        <button type="button" aria-label="Increase" onClick={() => setCount(i.id, i.counted + 1)} className="grid h-full w-7 place-items-center text-ink-2 hover:text-brand"><Plus size={12} /></button>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center">{v ? <span className="rounded-full bg-red-soft px-2 py-0.5 text-[0.78rem] font-semibold text-red">{sgn(v)}</span> : '0'}</td>
                    <td className="px-3 py-3 text-center">{v ? <Pill tone="red">⚠ Variance</Pill> : <Pill tone="green">✓ Matched</Pill>}</td>
                    <td className="px-3 py-3">
                      <span className="flex justify-center gap-1 text-ink-2">
                        <button type="button" aria-label={`View ${i.name}`} onClick={() => setView(i)} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-ink"><Eye size={14} /></button>
                        <button type="button" aria-label={`Edit ${i.name}`} onClick={() => inputs.current[i.id]?.select()} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-ink"><Pencil size={14} /></button>
                        <button type="button" aria-label={`Remove ${i.name}`} onClick={() => (setRemoved(r => new Set(r).add(i.id)), toast.info('Line removed', `${i.name} removed from this bin count.`))} className="grid size-7 place-items-center rounded-md hover:bg-red-soft hover:text-red"><Trash2 size={14} /></button>
                      </span>
                    </td>
                  </tr>
                );
              })}
              {!shown.length ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-ink-3">{varOnly ? 'No variances in this bin.' : 'No items.'}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <InvBtn href="/in-stock/cycle-count"><ChevronLeft size={15} /> Back to Cycle Count</InvBtn>
        <InvBtn onClick={recount}><RefreshCw size={15} className="text-brand" /> Recount</InvBtn>
        <InvBtn onClick={() => save()} disabled={busy}><Save size={15} className="text-brand" /> Save Count</InvBtn>
        <span className="flex-1" />
        <Link href="/in-stock/cycle-count/review" onClick={() => toast.success('Cycle count finished', `${d.cycle} sent for result review.`)} className="text-[0.88rem] font-semibold text-brand hover:underline">
          Finish &amp; Review →
        </Link>
        {nextBin ? (
          <InvBtn variant="orange" onClick={() => save(true)} disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : null} Next Bin <span className="font-normal opacity-90">({nextBin})</span> <ArrowRight size={15} />
          </InvBtn>
        ) : (
          <InvBtn variant="orange" onClick={() => (save(), router.push('/in-stock/cycle-count/review'))} disabled={busy}>
            Finish Count <ArrowRight size={15} />
          </InvBtn>
        )}
      </div>

      <Modal open={!!view} onClose={() => setView(null)} label="Item details" className="max-w-[440px]">
        {view ? (
          <div className="p-5">
            <div className="flex items-center gap-3">
              <span className="text-3xl">{view.emoji}</span>
              <div className="flex-1"><p className="font-semibold">{view.name}</p><p className="text-[0.8rem] text-ink-2">SKU: {view.sku}</p></div>
              <ModalClose onClick={() => setView(null)} />
            </div>
            <dl className="mt-4 space-y-2 text-[0.88rem]">
              <div className="flex justify-between"><dt className="text-ink-2">Bin</dt><dd className="font-semibold">{bin}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">System Qty</dt><dd className="font-semibold">{fmt(view.system)} {view.uom}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Counted Qty</dt><dd className="font-semibold">{fmt(counts[view.id] ?? view.counted)} {view.uom}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-2">Variance</dt><dd className="font-semibold text-red">{sgn((counts[view.id] ?? view.counted) - view.system)} {view.uom}</dd></div>
            </dl>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
