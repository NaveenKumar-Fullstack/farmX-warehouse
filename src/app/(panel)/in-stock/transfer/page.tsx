'use client';
import Image from 'next/image';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState, type ReactNode} from 'react';
import {ArrowLeftRight, ArrowRight, Ban, Box, Check, CheckCircle2, ChevronDown, ChevronsRight, FileText, FlaskConical, MapPin, Minus, Package, Plus, RefreshCw, Save} from 'lucide-react';
import {InvBtn, InvHeader, Pill} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inventoryBatchRepository, type TransferLogRow, type TransferView} from '@/repositories/inventory-batch.repository';
import {toast} from '@/store';

type Pos = {row: number; col: number};
const STEPS = ['Select Stock & Source', 'Choose Destination', 'Set Quantity', 'Review & Transfer'];
const ROWS = [4, 3, 2, 1];
const COLS = [1, 2, 3, 4, 5, 6, 7, 8];
const STEP_QTY = 100;
const DEFAULT_SOURCE: Pos = {row: 3, col: 4};
const DEFAULT_DEST: Pos = {row: 1, col: 7};

/** Accepts "R3-B04" or a storage-grid bin code "B04-02-05" (column, level pair, level). */
function parseFrom(v: string | null): Pos {
  if (!v) return DEFAULT_SOURCE;
  const a = /^R(\d)-?B0?(\d)$/i.exec(v.trim());
  if (a) return {row: Math.min(4, Math.max(1, +a[1])), col: Math.min(8, Math.max(1, +a[2]))};
  const b = /^B0?(\d)-0?(\d)-0?(\d)$/i.exec(v.trim());
  if (b) {
    const row = (+b[2] - 1) * 2 + (+b[3] === 4 ? 1 : 2);
    return {row: ((row - 1) % 4) + 1, col: Math.min(8, Math.max(1, +b[1]))};
  }
  return DEFAULT_SOURCE;
}
const same = (a: Pos | null, b: Pos | null) => !!a && !!b && a.row === b.row && a.col === b.col;

const LOG_TONE: Record<TransferLogRow['status'], string> = {
  Completed: 'bg-orange-soft text-[#c2410c] dark:text-orange',
  'In Progress': 'bg-[#fff6d6] text-[#a16207] dark:bg-amber-soft dark:text-amber',
  Draft: 'bg-grey-soft text-ink-2',
};

const Card = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('rounded-[18px] border border-line bg-surface p-5 shadow-card', className)}>{children}</section>;

function MiniSelect({label, value, options, onChange}: {label: string; value: string; options: string[]; onChange: (v: string) => void}) {
  return (
    <label className="relative inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[0.8rem]">
      <span className="text-ink-2">{label}</span>
      <b>{value}</b>
      <ChevronDown size={13} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

function LogTable({rows}: {rows: TransferLogRow[]}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-[0.84rem]">
        <thead className="text-[0.78rem] font-semibold text-ink-2">
          <tr>
            {['Transfer No.', 'SKU / Item', 'Batch No.', 'From Location', 'To Location', 'Quantity', 'Status', 'Date & Time'].map(h => (
              <th key={h} className="px-3 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-t [&>tr]:border-line">
          {rows.map(r => (
            <tr key={r.id}>
              <td className="px-3 py-3 font-semibold whitespace-nowrap">{r.id}</td>
              <td className="px-3 py-3">
                <span className="flex items-center gap-2.5">
                  <span className="grid h-8 w-10 shrink-0 place-items-center rounded-md bg-[#fff3e4] text-[1.05rem] dark:bg-amber-soft" aria-hidden>
                    {r.emoji}
                  </span>
                  <span>
                    <span className="block font-semibold whitespace-nowrap">{r.item}</span>
                    <span className="text-[0.74rem] text-ink-3">{r.sku}</span>
                  </span>
                </span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-ink-2">{r.batch}</td>
              <td className="px-3 py-3 whitespace-nowrap">
                <span className="mr-1.5 inline-block size-1.5 rounded-full bg-brand align-middle" />
                {r.from} <span className="ml-1 text-ink-3">→</span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap">
                <span className="mr-1.5 inline-block size-1.5 rounded-full bg-brand align-middle" />
                {r.to}
              </td>
              <td className="px-3 py-3 font-semibold whitespace-nowrap">
                {fmt(r.qty)} {r.uom}
              </td>
              <td className="px-3 py-3">
                <span className={cn('inline-flex rounded-md px-2 py-1 text-[0.74rem] font-semibold whitespace-nowrap', LOG_TONE[r.status])}>{r.status}</span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-ink-2">{r.at}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransferScreen({data}: {data: TransferView}) {
  const params = useSearchParams();
  const initialSource = parseFrom(params.get('from'));
  const [source] = useState<Pos>(initialSource);
  const [dest, setDest] = useState<Pos | null>(same(initialSource, DEFAULT_DEST) ? {row: 1, col: 8} : DEFAULT_DEST);
  const [warehouse, setWarehouse] = useState('WH-A');
  const [zone, setZone] = useState('Z1');
  const [itemIdx, setItemIdx] = useState(0);
  const [taken, setTaken] = useState<Record<string, number>>({});
  const item = data.items[itemIdx];
  const batches = item.batches.map(b => ({...b, qty: Math.max(0, b.qty - (taken[b.batch] ?? 0))}));
  const [checked, setChecked] = useState<Set<string>>(new Set(item.batches.slice(0, 2).map(b => b.batch)));
  const selectedTotal = batches.filter(b => checked.has(b.batch)).reduce((s, b) => s + b.qty, 0);
  const [qty, setQty] = useState(selectedTotal);
  const [remarks, setRemarks] = useState('Move stock to picking location for upcoming dispatch');
  const [stage, setStage] = useState(1);
  const [log, setLog] = useState<TransferLogRow[]>(data.log);
  const [activity, setActivity] = useState(data.activity);
  const [seq, setSeq] = useState(139);
  const [modal, setModal] = useState<'item' | 'activity' | 'all' | null>(null);

  const path = (p: Pos) => `${warehouse} > ${zone} > R${p.row} > B0${p.col}`;
  const occupied = (p: Pos) => data.occupied[p.row]?.includes(p.col);
  const sourceStock = batches.reduce((s, b) => s + b.qty, 0);
  const destStock = !dest ? 0 : same(dest, DEFAULT_DEST) ? data.bin.destStock : occupied(dest) ? data.bin.destStock + ((dest.row * 3 + dest.col) % 4) * 500 : 0;
  const advance = (n: number) => setStage(s => Math.max(s, n));

  /** FIFO allocation of the transfer quantity across the ticked batches. */
  const allocation = useMemo(() => {
    let left = qty;
    return batches
      .filter(b => checked.has(b.batch))
      .map(b => {
        const n = Math.min(left, b.qty);
        left -= n;
        return {batch: b.batch, qty: n};
      });
  }, [batches, checked, qty]);

  const toggle = (id: string) => {
    const n = new Set(checked);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setChecked(n);
    setQty(batches.filter(b => n.has(b.batch)).reduce((s, b) => s + b.qty, 0));
    advance(2);
  };
  const toggleAll = () => {
    const all = batches.every(b => checked.has(b.batch));
    const n = new Set(all ? [] : batches.map(b => b.batch));
    setChecked(n);
    setQty(all ? 0 : sourceStock);
    advance(2);
  };
  const setQ = (v: number) => {
    setQty(Math.max(0, Math.min(selectedTotal, Math.round(v))));
    advance(dest ? 4 : 3);
  };
  const clickCell = (p: Pos) => {
    if (same(p, source)) return toast.info('Source bin', `${path(p)} is the source. Pick a different bin as destination.`);
    setDest(p);
    advance(3);
  };
  const pickItem = (i: number) => {
    setItemIdx(i);
    const its = data.items[i].batches;
    const n = new Set(its.slice(0, 2).map(b => b.batch));
    setChecked(n);
    setQty(its.filter(b => n.has(b.batch)).reduce((s, b) => s + Math.max(0, b.qty - (taken[b.batch] ?? 0)), 0));
    setModal(null);
    toast.info('Item changed', `${data.items[i].name} · ${data.items[i].sku}`);
  };

  const validate = (): string | null => {
    if (!checked.size) return 'Select at least one batch to move.';
    if (!dest) return 'Choose a destination bin on the rack map.';
    if (same(dest, source)) return 'Destination must differ from the source bin.';
    if (qty <= 0) return 'Transfer quantity must be greater than zero.';
    if (qty > selectedTotal) return `Only ${fmt(selectedTotal)} ${item.uom} available in the selected batches.`;
    if (destStock + qty > data.bin.capacity) return `Destination has room for ${fmt(data.bin.capacity - destStock)} ${item.uom} only.`;
    return null;
  };
  const nowStr = () => new Date().toLocaleString('en-GB', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false});
  const record = (status: TransferLogRow['status']) => {
    const id = `TRF-25-${String(seq).padStart(4, '0')}`;
    setSeq(s => s + 1);
    const row: TransferLogRow = {id, item: item.name, sku: item.sku, emoji: item.emoji, batch: allocation.filter(a => a.qty).map(a => a.batch).join(', ') || [...checked][0] || '—', from: path(source), to: dest ? path(dest) : '—', qty, uom: item.uom, status, at: nowStr()};
    setLog(l => [row, ...l]);
    setActivity(a => [{at: row.at, who: 'Amit Verma', text: `${status === 'Draft' ? 'Saved draft' : 'Started'} ${id} · ${fmt(qty)} ${item.uom} ${item.name} B0${source.col} → ${dest ? `B0${dest.col}` : '—'}`}, ...a]);
    return id;
  };
  const saveDraft = () => {
    if (!checked.size) return toast.error('Nothing to save', 'Select at least one batch first.');
    const id = record('Draft');
    toast.info('Draft saved', `${id} saved as draft — finish it from the transfer log.`);
  };
  const transfer = () => {
    setStage(4);
    const err = validate();
    if (err) return toast.error('Cannot transfer', err);
    const id = record('In Progress');
    setTaken(t => {
      const n = {...t};
      allocation.forEach(a => (n[a.batch] = (n[a.batch] ?? 0) + a.qty));
      return n;
    });
    toast.success('Transfer started', `${id} · ${fmt(qty)} ${item.uom} from ${path(source)} to ${path(dest!)}.`);
    setQty(0);
    setChecked(new Set());
    setStage(1);
  };

  // dashed connector between source and destination (percent coordinates of the 8×4 cell area)
  const center = (p: Pos) => ({x: ((p.col - 0.5) / 8) * 100, y: ((ROWS.indexOf(p.row) + 0.5) / 4) * 100});
  let connector = '';
  if (dest) {
    const s = center(source);
    const e = center(dest);
    const dx = e.x > s.x ? 1 : e.x < s.x ? -1 : 0;
    const dy = e.y > s.y ? 1 : e.y < s.y ? -1 : 0;
    const sx = s.x + (dx || 1) * 5.6;
    const ex = dy ? e.x : e.x - dx * 5.6;
    const ey = dy ? e.y - dy * 9.5 : e.y;
    connector = `M${sx} ${s.y} Q${ex} ${s.y} ${ex} ${ey}`;
  }

  const stepsDone = [checked.size > 0, !!dest, stage >= 4 && qty > 0, false];
  const currentStep = stepsDone.findIndex(x => !x);

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: '03.18 Bin Transfer & Location Move'}]}
        icon={<ArrowLeftRight size={22} />}
        title="Bin Transfer & Location Move"
        subtitle="Move stock from one bin or location to another with real-time inventory update."
        actions={
          <InvBtn onClick={() => setModal('activity')}>
            <FileText size={16} className="text-brand" /> Activity Log
          </InvBtn>
        }
      />

      <nav aria-label="Transfer steps" className="grid gap-2 rounded-[18px] border border-line bg-surface p-1.5 shadow-card sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s, i) => {
          const n = i + 1;
          const on = stage === n;
          const done = stage > n;
          return (
            <button key={s} type="button" onClick={() => setStage(n)} aria-current={on ? 'step' : undefined} className={cn('flex h-11 items-center justify-center gap-2.5 rounded-xl text-[0.88rem] font-medium transition', on ? 'border border-brand/50 bg-orange-soft font-semibold text-brand' : 'text-ink-2 hover:bg-surface-2')}>
              <span className={cn('grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', on ? 'bg-brand text-white' : done ? 'bg-green text-white' : 'bg-surface-2 text-ink-2')}>{done ? <Check size={13} /> : n}</span>
              {s}
            </button>
          );
        })}
      </nav>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-[1.05rem] font-semibold">Transfer Item</h2>
            <button type="button" onClick={() => setModal('item')} className="inline-flex items-center gap-1.5 text-[0.86rem] font-semibold text-brand hover:underline">
              Change <RefreshCw size={13} />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-4 border-b border-line pb-6">
            <span className="grid h-[78px] w-[94px] shrink-0 place-items-center rounded-xl bg-[linear-gradient(160deg,#fff1d6,#f7d9a8)] text-[2.4rem] dark:bg-[linear-gradient(160deg,#3a2a12,#2b2010)]" aria-hidden>
              {item.emoji}
            </span>
            <div>
              <p className="text-[1.05rem] font-semibold">{item.name}</p>
              <p className="mt-0.5 text-[0.82rem] text-ink-2">SKU: {item.sku}</p>
              <div className="mt-2 flex gap-2">
                <Pill tone="orange">{item.category}</Pill>
                <Pill tone="grey">{item.uom}</Pill>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              {icon: <Box size={13} />, k: 'Total Stock', v: item.total, cls: 'text-brand'},
              {icon: <Package size={13} />, k: 'Available', v: item.available, cls: 'text-brand'},
              {icon: <FlaskConical size={13} />, k: 'QC Hold', v: item.qcHold, cls: 'text-brand'},
              {icon: <Ban size={13} />, k: 'Blocked', v: item.blocked, cls: 'text-red'},
            ].map(s => (
              <div key={s.k} className="rounded-xl bg-surface-2/70 p-2.5">
                <p className="flex items-start gap-1.5 text-[0.74rem] text-ink-2">
                  <span className={cn('mt-px', s.cls)}>{s.icon}</span>
                  {s.k}
                </p>
                <p className="mt-1.5 text-[0.92rem] font-semibold">
                  {fmt(s.v)} {item.uom}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex-1 text-[1.05rem] font-semibold">
              Rack Map – {warehouse} &gt; {zone}
            </h2>
            <MiniSelect label="Warehouse" value={warehouse} options={['WH-A', 'WH-B']} onChange={setWarehouse} />
            <MiniSelect label="Zone" value={zone} options={['Z1', 'Z2', 'Z3']} onChange={setZone} />
          </div>
          <div className="thin-scroll overflow-x-auto">
            <div className="mt-4 flex min-w-[480px] gap-3">
              <div className="grid grid-rows-4 gap-2.5 text-[0.76rem] text-ink-2">
                {ROWS.map(r => (
                  <span key={r} className="grid h-9 place-items-center">
                    R{r}
                  </span>
                ))}
              </div>
              <div className="flex-1">
                <div className="relative grid grid-cols-8 grid-rows-4 gap-2.5">
                  {ROWS.map(r =>
                    COLS.map(c => {
                      const p = {row: r, col: c};
                      const isSrc = same(p, source);
                      const isDst = same(p, dest);
                      return (
                        <button
                          key={`${r}-${c}`}
                          type="button"
                          title={path(p)}
                          onClick={() => clickCell(p)}
                          className={cn(
                            'flex h-9 items-center justify-center gap-1 rounded-md text-[0.74rem] font-semibold transition hover:ring-2 hover:ring-brand/40',
                            isSrc ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : isDst ? 'border-2 border-brand bg-surface text-brand' : occupied(p) ? 'bg-[#ffe7d3] dark:bg-[#4a2c18]' : 'bg-surface-2',
                          )}>
                          {isSrc || isDst ? (
                            <>
                              <MapPin size={12} /> B0{c}
                            </>
                          ) : null}
                        </button>
                      );
                    }),
                  )}
                  {connector ? (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden>
                      <path d={connector} fill="none" stroke="#ff5a14" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                    </svg>
                  ) : null}
                </div>
                <div className="mt-2 grid grid-cols-8 gap-2.5 text-center text-[0.76rem] text-ink-2">
                  {COLS.map(c => (
                    <span key={c}>B0{c}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 border-t border-line pt-3 text-[0.76rem] text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-brand" /> Selected (Source)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm border border-brand" /> Selected (Destination)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-[#ffe7d3] dark:bg-[#4a2c18]" /> Occupied
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3.5 rounded-sm bg-surface-2 ring-1 ring-line" /> Empty
            </span>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.62fr)]">
        <div className="relative grid gap-5 md:grid-cols-2 xl:col-span-2">
          {[
            {title: 'Source Bin (From)', img: '/Forklift with Pallets (3).png', pos: source, stock: sourceStock, hl: 'Available to Move', hlv: sourceStock},
            {title: 'Destination Bin (To)', img: '/Forklift with Pallets (4).png', pos: dest, stock: destStock, hl: 'After Transfer', hlv: destStock + qty},
          ].map((c, i) => (
            <Card key={c.title}>
              <h3 className="flex items-center gap-2 text-[0.94rem] font-semibold">
                <Box size={16} className="text-brand" /> {c.title}
              </h3>
              <div className="mt-3 flex gap-4">
                <div className="relative h-[110px] w-[110px] shrink-0 overflow-hidden rounded-xl">
                  <Image src={c.img} alt="" fill sizes="110px" className="object-cover" />
                  {c.pos ? <span className="absolute top-1.5 left-1/2 -translate-x-1/2 rounded bg-brand px-1.5 text-[0.6rem] font-bold text-white">B0{c.pos.col}</span> : null}
                </div>
                <div className="min-w-0 flex-1 text-[0.82rem]">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <MapPin size={13} className="text-brand" /> {c.pos ? path(c.pos) : 'Pick a bin on the rack map'}
                  </p>
                  <div className="mt-2 flex justify-between py-1">
                    <span className="text-ink-2">Bin Capacity</span>
                    <b>
                      {fmt(data.bin.capacity)} {item.uom}
                    </b>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-ink-2">Current Stock</span>
                    <b>
                      {fmt(c.stock)} {item.uom}
                    </b>
                  </div>
                  <div className={cn('mt-2 flex justify-between rounded-lg px-2.5 py-1.5 font-semibold', i === 1 && c.hlv > data.bin.capacity ? 'bg-red-soft text-red' : 'bg-orange-soft text-brand')}>
                    <span>{c.hl}</span>
                    <span>
                      {fmt(c.hlv)} {item.uom}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          ))}
          <span className="absolute top-1/2 left-1/2 hidden size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-brand shadow-card md:grid">
            <ArrowRight size={15} />
          </span>
        </div>

        <Card>
          <h3 className="text-[0.94rem] font-semibold">Movement Steps</h3>
          <ol className="mt-3 space-y-2">
            {['Select item & source bin', 'Choose destination bin', 'Set transfer quantity', 'Review & confirm'].map((s, i) => {
              const done = stepsDone[i];
              const cur = i === currentStep;
              return (
                <li key={s} className={cn('flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[0.84rem]', cur && 'border border-brand/40 bg-orange-soft/70 font-semibold text-brand', !done && !cur && 'text-ink-3')}>
                  <span className={cn('grid size-5 place-items-center rounded-full text-[0.7rem] font-bold', done || cur ? 'bg-brand text-white' : 'bg-surface-2 text-ink-3', cur && 'border border-brand bg-surface text-brand')}>{i + 1}</span>
                  <span className="flex-1">{s}</span>
                  {done ? <CheckCircle2 size={16} className="fill-brand text-white" /> : null}
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <h3 className="text-[0.94rem] font-semibold">
            Batch Details <span className="text-[0.8rem] font-normal text-ink-2">({batches.length} Batches – Available at Source)</span>
          </h3>
          <div className="thin-scroll mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[0.84rem]">
              <thead className="text-[0.78rem] font-semibold text-ink-2">
                <tr>
                  <th className="w-10 py-2">
                    <input type="checkbox" aria-label="Select all batches" checked={batches.length > 0 && batches.every(b => checked.has(b.batch))} onChange={toggleAll} className="size-4 accent-[#ff5a14]" />
                  </th>
                  <th className="py-2">Batch No.</th>
                  <th className="py-2">Mfg. Date</th>
                  <th className="py-2">Expiry Date</th>
                  <th className="py-2 text-right">Available Qty</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:border-t [&>tr]:border-line">
                {batches.map(b => (
                  <tr key={b.batch} onClick={() => toggle(b.batch)} className="cursor-pointer hover:bg-surface-2">
                    <td className="py-2.5">
                      <input type="checkbox" aria-label={`Select ${b.batch}`} checked={checked.has(b.batch)} onClick={e => e.stopPropagation()} onChange={() => toggle(b.batch)} className="size-4 accent-[#ff5a14]" />
                    </td>
                    <td className="py-2.5 font-semibold">{b.batch}</td>
                    <td className="py-2.5 text-ink-2">{b.mfg}</td>
                    <td className="py-2.5 text-ink-2">{b.expiry}</td>
                    <td className="py-2.5 text-right font-semibold">
                      {fmt(b.qty)} {item.uom}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[0.94rem] font-semibold">Transfer Quantity</h3>
            <span className="text-[0.82rem] text-ink-2">
              Total Selected:{' '}
              <span className="ml-1 rounded-md bg-orange-soft px-2 py-0.5 font-semibold text-brand">
                {fmt(selectedTotal)} {item.uom}
              </span>
            </span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-xl border border-line px-3 py-4">
              <button type="button" aria-label="Decrease" onClick={() => setQ(qty - STEP_QTY)} className="grid size-7 place-items-center rounded-full bg-orange-soft text-brand hover:brightness-95">
                <Minus size={14} />
              </button>
              <label className="flex items-baseline gap-1.5">
                <input aria-label="Transfer quantity" value={fmt(qty)} onChange={e => setQ(Number(e.target.value.replace(/\D/g, '')) || 0)} className="w-[72px] bg-transparent text-right text-[1.1rem] font-semibold outline-none" inputMode="numeric" />
                <span className="text-[0.8rem] text-ink-3">{item.uom}</span>
              </label>
              <button type="button" aria-label="Increase" onClick={() => setQ(qty + STEP_QTY)} className="grid size-7 place-items-center rounded-full bg-orange-soft text-brand hover:brightness-95">
                <Plus size={14} />
              </button>
            </div>
            <div className="rounded-xl bg-surface-2/70 px-3 py-2.5 text-[0.78rem]">
              <p className="font-medium">Allocation</p>
              {allocation.length ? (
                allocation.map(a => (
                  <p key={a.batch} className="mt-1 flex justify-between gap-2 text-ink-2">
                    <span>
                      <span className="mr-1.5 inline-block size-1.5 rounded-full bg-brand align-middle" />
                      {a.batch}:
                    </span>
                    <b className="text-ink">
                      {fmt(a.qty)} {item.uom}
                    </b>
                  </p>
                ))
              ) : (
                <p className="mt-1 text-ink-3">No batch selected</p>
              )}
            </div>
          </div>
          <p className="mt-4 text-[0.84rem] font-semibold">
            Remarks <span className="font-normal text-ink-3">(Optional)</span>
          </p>
          <label className="mt-1.5 flex h-10 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand">
            <input
              value={remarks}
              maxLength={200}
              onChange={e => {
                setRemarks(e.target.value);
                advance(4);
              }}
              placeholder="Add a note for the team"
              className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none"
            />
            <span className="shrink-0 text-[0.74rem] text-ink-3">{remarks.length} / 200</span>
          </label>
        </Card>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <InvBtn onClick={saveDraft} className="min-w-[140px]">
          <Save size={16} className="text-brand" /> Save as Draft
        </InvBtn>
        <InvBtn variant="orange" onClick={transfer} className="min-w-[156px]">
          <ChevronsRight size={17} /> Transfer Stock
        </InvBtn>
      </div>

      <Card>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-[1.05rem] font-semibold">
            <RefreshCw size={16} className="text-brand" /> Recent Transfer Log
          </h2>
          <button type="button" onClick={() => setModal('all')} className="inline-flex items-center gap-1 text-[0.86rem] font-semibold text-brand hover:underline">
            View All <ArrowRight size={14} />
          </button>
        </div>
        <div className="mt-2">
          <LogTable rows={log.slice(0, 3)} />
        </div>
      </Card>

      <Modal open={modal === 'item'} onClose={() => setModal(null)} label="Change transfer item" className="max-w-[520px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1.3rem] font-semibold">Change transfer item</h2>
            <ModalClose onClick={() => setModal(null)} />
          </div>
          <ul className="mt-4 space-y-2">
            {data.items.map((it, i) => (
              <li key={it.sku}>
                <button type="button" onClick={() => pickItem(i)} className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-brand', i === itemIdx ? 'border-brand bg-orange-soft/60' : 'border-line')}>
                  <span className="grid size-11 place-items-center rounded-lg bg-[#fff3e4] text-[1.4rem] dark:bg-amber-soft" aria-hidden>
                    {it.emoji}
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{it.name}</span>
                    <span className="text-[0.78rem] text-ink-3">
                      {it.sku} · {it.batches.length} batches · {fmt(it.available)} {it.uom} available
                    </span>
                  </span>
                  {i === itemIdx ? <Check size={16} className="text-brand" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Modal>

      <Modal open={modal === 'activity'} onClose={() => setModal(null)} label="Activity log" className="max-w-[560px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1.3rem] font-semibold">Activity Log</h2>
            <ModalClose onClick={() => setModal(null)} />
          </div>
          <ol className="thin-scroll mt-4 max-h-[60vh] space-y-3 overflow-y-auto">
            {activity.map((a, i) => (
              <li key={`${a.at}-${i}`} className="flex gap-3">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />
                <div>
                  <p className="text-[0.88rem] font-medium">{a.text}</p>
                  <p className="text-[0.76rem] text-ink-3">
                    {a.who} · {a.at}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Modal>

      <Modal open={modal === 'all'} onClose={() => setModal(null)} label="All transfers" className="max-w-[1100px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1.3rem] font-semibold">Transfer Log ({log.length})</h2>
            <ModalClose onClick={() => setModal(null)} />
          </div>
          <div className="thin-scroll mt-3 max-h-[70vh] overflow-y-auto">
            <LogTable rows={log} />
          </div>
        </div>
      </Modal>
    </div>
  );
}

function TransferPageInner() {
  const res = useResource(inventoryBatchRepository.transfer);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <TransferScreen data={d} />;
}

export default function BinTransferPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TransferPageInner />
    </Suspense>
  );
}
