'use client';
import Image from 'next/image';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowLeftRight, Building2, CalendarDays, Camera, Check, ClipboardList, FileText, Mail, MapPin, Monitor, NotebookPen, Printer, Scale, Sparkles, SquarePen, Weight} from 'lucide-react';
import {PackStepper, PCard, PCheck, PickHeader, PKV, PP, PTag, Thumb, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickpackPackingRepository as repo, type StationData} from '@/repositories/pickpack-packing.repository';
import type {StationItem} from '@/mocks/pickpack-packing.mock';

export default function PackingStationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Station />
    </Suspense>
  );
}

function Station() {
  const order = useSearchParams().get('order');
  const {status, data, error, retry} = useResource(() => repo.station(order), [order]);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Workspace key={data.order.id} data={data} />;
}

function Workspace({data}: {data: StationData}) {
  const router = useRouter();
  const [items, setItems] = useState<StationItem[]>(data.items);
  const [carton, setCarton] = useState(data.carton);
  const [notes, setNotes] = useState(data.notes);
  const [modal, setModal] = useState<'note' | 'order' | null>(null);
  const [busy, setBusy] = useState(false);

  const totalUnits = items.reduce((s, i) => s + i.pickQty, 0);
  const packedUnits = items.reduce((s, i) => s + (i.checked ? Math.min(i.packQty, i.pickQty) : 0), 0);
  const doneSkus = items.filter(i => i.checked && i.packQty === i.pickQty).length;
  const allPacked = doneSkus === items.length;
  const progressPct = Math.round(((1 + (totalUnits ? packedUnits / totalUnits : 0)) / 4) * 100);
  const selected = data.cartons.find(c => c.id === carton) ?? data.cartons[1];

  const patch = (sku: string, p: Partial<StationItem>) => setItems(list => list.map(i => (i.sku === sku ? {...i, ...p} : i)));
  const toggle = (i: StationItem, v: boolean) => patch(i.sku, v ? {checked: true, packQty: i.packQty || i.pickQty} : {checked: false});
  const setQty = (i: StationItem, raw: string) => {
    const n = Math.max(0, Math.min(i.pickQty, Math.floor(Number(raw) || 0)));
    patch(i.sku, {packQty: n, checked: n === 0 ? false : i.checked});
  };

  const verify = () => {
    const ok = items.filter(i => i.packQty === i.pickQty);
    setItems(list => list.map(i => (i.packQty === i.pickQty ? {...i, checked: true} : i)));
    const missing = items.length - ok.length;
    if (missing) toast.error('Quantity mismatch', `${missing} SKU${missing > 1 ? 's' : ''} not packed in full — enter the pack qty to match pick qty.`);
    else toast.success('All items verified', `${items.length} of ${items.length} SKUs match the picked quantity.`);
  };

  const chooseCarton = (id: string) => {
    const c = data.cartons.find(x => x.id === id);
    if (c?.tooSmall) return toast.error(`${c.id} is too small`, `Estimated weight ${data.order.weight} needs ${data.recommended} or larger.`);
    setCarton(id);
  };

  const complete = async () => {
    if (!allPacked) return toast.error('Packing incomplete', `${doneSkus} of ${items.length} SKUs packed. Pack and tick every item first.`);
    setBusy(true);
    try {
      await repo.completePacking(items, carton);
      toast.success('Packing completed', `${data.order.id} moved to Packing QC & Seal Verification.`);
      router.push(PP.qc);
    } catch (e) {
      toast.error('Could not complete packing', (e as Error).message);
      setBusy(false);
    }
  };

  const repack = async () => {
    await repo.resetPacking();
    setItems(data.items.map(i => ({...i, packQty: 0, checked: false})));
    setCarton(data.recommended);
    toast.info('Repack started', 'Item checks cleared and carton reset to the recommendation.');
  };

  const chip = (icon: ReactNode, label: string, value: string) => (
    <div className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2 shadow-card">
      {icon}
      <div className="leading-tight">
        <p className="text-[0.7rem] text-ink-3">{label}</p>
        <p className="text-[0.86rem] font-bold">{value}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-5 pb-2">
      <PickHeader
        crumb="Packing details"
        title="Packing Station Workspace"
        subtitle="Pack verified items into the right carton, add protective materials, print label and complete packing."
        noToday
        right={
          <div className="flex flex-wrap gap-2.5">
            {chip(<span className="grid size-8 place-items-center rounded-full bg-[#2b2f38] text-[0.7rem] font-bold text-white">RK</span>, 'Packer', data.meta.packer)}
            {chip(<Monitor size={18} className="text-brand" />, 'Station', data.meta.station)}
            {chip(<CalendarDays size={18} className="text-brand" />, 'Shift', data.meta.shift)}
          </div>
        }
      />

      <PackStepper step={1} />

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,19rem)]">
        {/* left column */}
        <div className="space-y-5">
          <PCard title="Order Summary" action={<PTag tone="orange">{data.order.id}</PTag>} className="p-4">
            <div className="-mt-1 text-[0.8rem]">
              <SummaryRow icon={<Mail size={13} />} k="Customer" v={data.order.customer} />
              <SummaryRow icon={<MapPin size={13} />} k="Destination" v={data.order.destination} />
              <SummaryRow icon={<FileText size={13} />} k="Order Type" v={data.order.orderType} />
              <SummaryRow icon={<CalendarDays size={13} />} k="Ship By" v={data.order.shipBy} />
              <SummaryRow icon={<ClipboardList size={13} />} k="Total Items" v={data.order.totalItems} />
              <SummaryRow icon={<Scale size={13} />} k="Estimated Weight" v={data.order.weight} />
            </div>
          </PCard>

          <PCard title="Order Progress" action={<PTag tone="orange">{allPacked ? 'Packed' : 'Packing'}</PTag>} className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-brand transition-all" style={{width: `${progressPct}%`}} />
              </div>
              <span className="text-[0.74rem] text-ink-2">2 of 4 steps</span>
            </div>
            <ul className="mt-3 space-y-2 text-[0.8rem]">
              {data.progress.map((p, i) => {
                const done = i === 0 || (i === 1 && allPacked);
                const current = i === 1;
                return (
                  <li key={p.label} className="flex items-center gap-2">
                    <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border', done || current ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{done || current ? <Check size={10} strokeWidth={3} /> : null}</span>
                    <span className={cn('flex-1', current && 'font-semibold')}>{p.label}</span>
                    <span className={cn('text-[0.72rem]', current ? 'text-brand' : 'text-ink-3')}>{i === 0 ? p.note : current ? (allPacked ? 'Ready for QC' : `${packedUnits}/${totalUnits} units`) : p.note}</span>
                  </li>
                );
              })}
            </ul>
          </PCard>

          <PCard title="Barcode Label" note="(Package)" className="p-4">
            <div className="rounded-xl border border-line p-3">
              <div className="flex items-start justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span className="grid size-5 place-items-center rounded bg-brand text-[0.6rem] font-bold text-white">F</span>
                  <span className="leading-none">
                    <span className="block text-[0.72rem] font-bold">
                      Farm<span className="text-brand">X</span>
                    </span>
                    <span className="text-[0.48rem] text-ink-3">WAREHOUSE</span>
                  </span>
                </span>
                <span className="text-right leading-tight">
                  <span className="block text-[0.8rem] font-bold">{data.order.id}</span>
                  <span className="text-[0.66rem] text-ink-3">
                    {data.meta.station} · {selected.id.toUpperCase()}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex items-end gap-3">
                <div className="min-w-0 flex-1">
                  <Barcode />
                  <p className="mt-0.5 text-center text-[0.62rem] tracking-wide">{data.barcode.code}</p>
                </div>
                <QrMark />
              </div>
              <p className="mt-2 border-t border-line pt-2 text-center text-[0.68rem] text-ink-2">
                {data.barcode.package} &nbsp;|&nbsp; {data.order.weight}
              </p>
            </div>
          </PCard>
        </div>

        {/* middle column */}
        <div className="space-y-5">
          <PCard
            title="Item Checklist"
            note={`(${items.length} SKUs)`}
            action={
              <PTag tone="grey" className="font-medium">
                Packed: {packedUnits} / {totalUnits} Units
              </PTag>
            }
            className="p-4">
            <ul className="divide-y divide-line">
              {items.map(i => {
                const ok = i.checked && i.packQty === i.pickQty;
                return (
                  <li key={i.sku} className="flex items-center gap-2.5 py-3">
                    <PCheck checked={i.checked} onChange={v => toggle(i, v)} />
                    <Thumb emoji={i.emoji} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.82rem] font-semibold">{i.name}</p>
                      <p className="truncate text-[0.7rem] text-ink-3">SKU {i.sku}</p>
                      <span className="mt-1 inline-block rounded-md bg-muted px-1.5 py-0.5 text-[0.66rem] text-ink-2">{i.unit}</span>
                    </div>
                    <div className="w-10 text-center">
                      <p className="text-[0.64rem] text-ink-3">Pick Qty</p>
                      <p className="mt-1 text-[0.86rem] font-semibold">{i.pickQty}</p>
                    </div>
                    <label className="w-12 text-center">
                      <span className="block text-[0.64rem] text-ink-3">Pack Qty</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={i.pickQty}
                        value={i.packQty}
                        onChange={e => setQty(i, e.target.value)}
                        aria-label={`Pack quantity for ${i.name}`}
                        className={cn('mt-0.5 h-8 w-full rounded-lg border bg-surface text-center text-[0.86rem] font-semibold outline-none [appearance:textfield] focus:border-brand [&::-webkit-inner-spin-button]:appearance-none', i.packQty === 0 ? 'border-brand/70' : 'border-line')}
                      />
                    </label>
                    <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', ok ? 'bg-green-soft text-green' : 'text-transparent')}>
                      <Check size={12} strokeWidth={3} />
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-line pt-3 text-[0.8rem]">
              <span className="font-semibold">
                Packed {packedUnits} / {totalUnits} units
              </span>
              <span className="text-ink-2">
                | &nbsp;{doneSkus} of {items.length} SKUs
              </span>
              <button type="button" onClick={verify} className={pbtn('orange', 'ml-auto h-9 rounded-lg px-4 text-[0.8rem]')}>
                <Check size={14} strokeWidth={3} /> Verify Items
              </button>
            </div>
          </PCard>

          <PCard title="Station Tools" className="p-4">
            <div className="grid grid-cols-3 gap-2.5">
              <Tool icon={<Printer size={17} />} label="Print Label" hot onClick={() => window.print()} />
              <Tool icon={<Camera size={17} />} label="Scan / Re-scan" onClick={() => router.push(PP.scan)} />
              <Tool icon={<Weight size={17} />} label="Weigh Package" onClick={() => router.push(PP.weight)} />
              <Tool icon={<SquarePen size={17} />} label="Add Note" onClick={() => setModal('note')} />
              <Tool icon={<FileText size={17} />} label="View Order" onClick={() => setModal('order')} />
              <Tool icon={<AlertTriangle size={17} />} label="Report Issue" onClick={() => router.push(PP.exceptions)} />
            </div>
            {notes.length ? (
              <p className="mt-3 flex items-center gap-1.5 text-[0.74rem] text-ink-2">
                <NotebookPen size={13} /> {notes.length} note{notes.length > 1 ? 's' : ''} on this order
              </p>
            ) : null}
          </PCard>
        </div>

        {/* right column */}
        <PCard
          title={<span className="inline-block max-w-[7rem] leading-tight">Carton / Pack Selection</span>}
          action={
            <PTag tone="amber" className="gap-1">
              <Sparkles size={11} /> Auto Recommendation
            </PTag>
          }
          className="self-start p-4 lg:col-span-2 xl:col-span-1">
          <p className="-mt-1 mb-2.5 text-[0.76rem] font-medium text-ink-2">Recommended Box Sizes</p>
          <div role="radiogroup" aria-label="Carton size" className="space-y-2.5">
            {data.cartons.map(c => {
              const on = c.id === carton;
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => chooseCarton(c.id)} className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition', on ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50', c.tooSmall && 'opacity-80')}>
                  <Radio on={on} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-[0.84rem] font-semibold">{c.id}</span>
                    <span className="text-[0.7rem] text-ink-3">{c.dims}</span>
                  </span>
                  {c.tooSmall ? <PTag tone="red">Too small</PTag> : null}
                </button>
              );
            })}
            <div className="rounded-xl border border-brand/60 bg-orange-soft/40 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="relative h-14 w-36 overflow-hidden rounded-md">
                  <Image src="/Forklift with Pallets (3).png" alt={`${selected.id} carton`} fill sizes="144px" className="object-cover" />
                  <span className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded bg-[#c99a62] text-center text-[0.56rem] font-bold text-[#5a3b14]">{selected.id.toUpperCase()}</span>
                </div>
                <Radio on />
              </div>
              <div className="mt-2.5 flex items-center justify-between text-[0.84rem]">
                <span className="font-semibold">{selected.id}</span>
                {selected.id === data.recommended ? <span className="text-[0.72rem] font-semibold text-brand">(Recommended)</span> : null}
              </div>
              <p className="text-[0.72rem] text-ink-2">{selected.dims}</p>
              <div className="mt-2 flex items-end justify-between gap-2 text-[0.72rem] text-ink-2">
                <span>
                  Max Weight: <b className="text-ink">{selected.maxWeight}</b>
                </span>
                <span>
                  Est. Weight: <b className="text-ink">{data.order.weight}</b>
                </span>
              </div>
            </div>
          </div>
        </PCard>
      </div>

      <div className="sticky bottom-3 z-10 grid gap-3 rounded-[20px] border border-line bg-surface p-3 shadow-card sm:grid-cols-3">
        <button type="button" onClick={() => window.print()} className={pbtn('outline-orange', 'h-10')}>
          <Printer size={15} /> Print Label
        </button>
        <button type="button" onClick={repack} className={pbtn('outline-orange', 'h-10')}>
          <ArrowLeftRight size={15} /> Repack / Change Carton
        </button>
        <button type="button" onClick={complete} disabled={busy} aria-disabled={!allPacked} className={pbtn('orange', cn('h-10 text-[0.95rem]', !allPacked && 'opacity-80'))}>
          <Check size={16} strokeWidth={3} /> {busy ? 'Completing…' : 'Complete Packing'}
        </button>
      </div>

      <NoteModal
        open={modal === 'note'}
        onClose={() => setModal(null)}
        notes={notes}
        onSave={async n => {
          try {
            setNotes(await repo.addNote(n));
            toast.success('Note added', `Saved to ${data.order.id}.`);
            setModal(null);
          } catch (e) {
            toast.error('Could not save note', (e as Error).message);
          }
        }}
      />

      <Modal open={modal === 'order'} onClose={() => setModal(null)} label="Order details" className="max-w-lg">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-[1.02rem] font-bold">
            <Building2 size={17} className="text-brand" /> {data.order.id}
          </h2>
          <ModalClose onClick={() => setModal(null)} />
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-3">
          <PKV k="Customer" v={data.order.customer} />
          <PKV k="Destination" v={data.order.destination} />
          <PKV k="Order Type" v={data.order.orderType} />
          <PKV k="Ship By" v={data.order.shipBy} />
          <PKV k="Carton" v={`${selected.id} · ${selected.dims}`} />
          <PKV k="Estimated Weight" v={data.order.weight} />
          <p className="mt-3 mb-1 text-[0.84rem] font-semibold">Items</p>
          <ul className="divide-y divide-line text-[0.84rem]">
            {items.map(i => (
              <li key={i.sku} className="flex items-center gap-3 py-2">
                <Thumb emoji={i.emoji} size="sm" />
                <span className="min-w-0 flex-1">
                  {i.name} <span className="text-ink-3">· {i.sku}</span>
                </span>
                <span className="text-ink-2">
                  {i.packQty}/{i.pickQty}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </div>
  );
}

const SummaryRow = ({icon, k, v}: {icon: ReactNode; k: string; v: string}) => (
  <div className="flex items-start gap-2 py-1.5">
    <span className="mt-0.5 text-ink-3">{icon}</span>
    <span className="text-ink-2">{k}</span>
    <span className="ml-auto text-right font-semibold">{v}</span>
  </div>
);

const Radio = ({on}: {on: boolean}) => <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border', on ? 'border-brand' : 'border-line-strong')}>{on ? <span className="size-2 rounded-full bg-brand" /> : null}</span>;

function Tool({icon, label, onClick, hot}: {icon: ReactNode; label: string; onClick: () => void; hot?: boolean}) {
  return (
    <button type="button" onClick={onClick} className={cn('flex h-[4.4rem] flex-col items-center justify-center gap-1.5 rounded-xl border px-1 text-[0.78rem] transition', hot ? 'border-brand/60 bg-orange-soft/60 font-semibold text-brand' : 'border-line text-ink-2 hover:border-brand hover:text-ink')}>
      {icon}
      <span className="text-center leading-tight">{label}</span>
    </button>
  );
}

/** Decorative Code-128-style bars. */
function Barcode() {
  const bars = [2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 1, 2];
  let x = 0;
  return (
    <svg viewBox="0 0 120 34" className="h-10 w-full" preserveAspectRatio="none" aria-hidden>
      {bars.map((w, i) => {
        const r = i % 2 === 0 ? <rect key={i} x={x} y={0} width={w * 0.9} height={34} fill="currentColor" /> : null;
        x += w * 1.05;
        return r;
      })}
    </svg>
  );
}

function QrMark() {
  return (
    <svg viewBox="0 0 21 21" className="size-9 shrink-0" aria-hidden>
      {[
        [0, 0],
        [12, 0],
        [0, 12],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.75} y={y + 0.75} width={7.5} height={7.5} fill="none" stroke="currentColor" strokeWidth={1.5} />
          <rect x={x + 3} y={y + 3} width={3} height={3} fill="currentColor" />
        </g>
      ))}
      <rect x={13} y={13} width={2.5} height={2.5} fill="currentColor" />
      <rect x={17.5} y={13} width={2.5} height={2.5} fill="currentColor" />
      <rect x={15.25} y={15.25} width={2.5} height={2.5} fill="currentColor" />
      <rect x={13} y={17.5} width={2.5} height={2.5} fill="currentColor" />
      <rect x={17.5} y={17.5} width={2.5} height={2.5} fill="currentColor" />
    </svg>
  );
}

function NoteModal({open, onClose, notes, onSave}: {open: boolean; onClose: () => void; notes: string[]; onSave: (n: string) => Promise<void>}) {
  const [text, setText] = useState('');
  return (
    <Modal open={open} onClose={onClose} label="Add note" className="max-w-md">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-[1.02rem] font-bold">Add Note</h2>
        <ModalClose onClick={onClose} />
      </div>
      <div className="space-y-3 p-5">
        {notes.length ? (
          <ul className="max-h-32 space-y-1.5 overflow-y-auto text-[0.8rem] text-ink-2">
            {notes.map((n, i) => (
              <li key={i} className="rounded-lg bg-muted px-3 py-2">
                {n}
              </li>
            ))}
          </ul>
        ) : null}
        <textarea autoFocus value={text} onChange={e => setText(e.target.value.slice(0, 300))} rows={4} placeholder="e.g. Added extra bubble wrap for vaccine vials" className="w-full resize-none rounded-xl border border-line bg-surface p-3 text-[0.86rem] outline-none focus:border-brand" />
        <p className="text-right text-[0.72rem] text-ink-3">{text.length} / 300</p>
      </div>
      <div className="flex justify-end gap-2 border-t border-line px-5 py-4">
        <button type="button" onClick={onClose} className={pbtn('white', 'h-10')}>
          Cancel
        </button>
        <button
          type="button"
          disabled={!text.trim()}
          onClick={async () => {
            await onSave(text);
            setText('');
          }}
          className={pbtn('orange', 'h-10')}>
          Save Note
        </button>
      </div>
    </Modal>
  );
}
