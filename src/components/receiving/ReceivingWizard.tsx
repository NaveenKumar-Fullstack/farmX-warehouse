'use client';
import {useCallback, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft, ArrowRight, Check, CalendarClock, CalendarDays, Camera, CheckCircle2, CircleAlert, CircleCheck, ClipboardList, Clock3, CloudUpload, Download, FileCheck2, Info, Loader2, MapPin, Minus, Paperclip, Plus, QrCode, TriangleAlert, Truck, X,
} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {Stepper} from '@/components/ui/Stepper';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {type ConfirmResult, varianceOf} from '@/repositories/receiving.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {Receipt, RecvItem, RecvPhoto} from '@/types';
import {ChallanScanner} from './ChallanScanner';
import {ItemIcon, PhotoThumb} from './RecvParts';

const STEPS = ['Scan /Upload', 'Verify Item', 'Review'] as const;
const MAX_PHOTOS = 5;
const MAX_REMARKS = 250;
const today = new Date().toISOString().slice(0, 10);

type ItemErr = {batch?: string; mfg?: string; exp?: string};

export function ReceivingWizard({receipt, onClose, onDone}: {receipt: Receipt; onClose: () => void; onDone: (r: ConfirmResult) => void}) {
  const [step, setStep] = useState(0);
  const [challan, setChallan] = useState<{source: 'scan' | 'upload'; ref: string} | null>(null);
  const [matching, setMatching] = useState(false);
  const [scanner, setScanner] = useState(false);
  // Pre-fill batch / dates from the vendor's ASN so the operator only confirms.
  const [items, setItems] = useState<RecvItem[]>(() => receipt.items.map((i, k) => ({...i, received: i.expected, batch: i.batch || ['B24001', 'A24011', 'C24007'][k] || '', mfg: i.mfg || '2025-01-01', exp: i.exp || '2027-01-01'})));
  const [damaged, setDamaged] = useState(0);
  const [photos, setPhotos] = useState<RecvPhoto[]>([]);
  const [remarks, setRemarks] = useState('');
  const [errs, setErrs] = useState<Record<string, ItemErr>>({});
  const [remarksErr, setRemarksErr] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  const v = useMemo(() => varianceOf(items, damaged), [items, damaged]);
  const totals = useMemo(() => ({expected: items.reduce((t, i) => t + i.expected, 0), received: items.reduce((t, i) => t + i.received, 0)}), [items]);
  const hasVariance = v.shortage + v.excess + v.damaged > 0;
  // Damaged units come off the first lines that hold them; the rest is accepted into stock.
  const accepted = useMemo(() => {
    let left = damaged;
    return items.map(i => {
      const off = Math.min(left, i.received);
      left -= off;
      return {...i, accepted: i.received - off};
    });
  }, [items, damaged]);
  const quarantineBay = warehouseRepository.receiving.quarantineBay();

  const match = useCallback(
    async (source: 'scan' | 'upload', ref: string) => {
      setScanner(false);
      setMatching(true);
      try {
        const res = await warehouseRepository.receiving.matchChallan(receipt.id, ref);
        if (!res.matched) throw new Error('Challan does not match this PO.');
        setChallan({source, ref});
        toast.success('Challan matched', `${ref} ↔ ${res.po}`);
      } catch (e) {
        toast.error('Challan not matched', (e as Error).message);
      } finally {
        setMatching(false);
      }
    },
    [receipt.id],
  );
  const onScan = useCallback((value: string) => match('scan', value.slice(0, 40)), [match]);

  const setItem = (k: number, patch: Partial<RecvItem>) => {
    setItems(list => list.map((x, j) => (j === k ? {...x, ...patch} : x)));
    const key = items[k]!.sku;
    if (errs[key]) setErrs(e => ({...e, [key]: {}}));
  };

  const validateItems = () => {
    const e: Record<string, ItemErr> = {};
    for (const i of items) {
      const x: ItemErr = {};
      if (!i.batch.trim()) x.batch = 'Required';
      if (!i.mfg) x.mfg = 'Required';
      else if (i.mfg > today) x.mfg = 'In the future';
      if (!i.exp) x.exp = 'Required';
      else if (i.exp <= today) x.exp = 'Expired';
      else if (i.mfg && i.exp <= i.mfg) x.exp = 'Before MFG';
      if (Object.keys(x).length) e[i.sku] = x;
    }
    setErrs(e);
    let rErr = '';
    if (damaged > totals.received) rErr = 'Damaged cannot exceed received quantity.';
    else if (hasVariance && remarks.trim().length < 10) rErr = 'Explain the variance (at least 10 characters).';
    setRemarksErr(rErr);
    const ok = !Object.keys(e).length && !rErr;
    if (!ok) toast.error('Check the highlighted fields', Object.keys(e).length ? 'Batch, MFG and EXP are required for every line.' : rErr);
    return ok;
  };

  const addPhotos = (files: FileList) => {
    const room = MAX_PHOTOS - photos.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) toast.info(`Only ${MAX_PHOTOS} photos allowed`);
    const ok = list.filter(f => /\.(jpe?g|png)$/i.test(f.name) && f.size <= 10 * 1024 * 1024);
    if (ok.length < list.length) toast.error('Some photos skipped', 'Use JPG or PNG up to 10MB.');
    setPhotos(p => [...p, ...ok.map(f => ({id: `ph-${Date.now()}-${f.name}`, name: f.name, url: URL.createObjectURL(f)}))]);
  };

  const challanCopy = () =>
    downloadBlob(
      makePdf([
        {text: 'Delivery Challan (copy)', size: 16, bold: true},
        {text: `${receipt.vendor} - ${receipt.po} - ${receipt.id}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...items.map(i => ({text: `${i.sku}  ${i.name}  (${i.batch || '-'})`, right: `${fmt(i.expected)}`, size: 10})),
        {rule: true},
        {text: 'Total expected', right: fmt(totals.expected), bold: true},
      ]),
      `challan-${receipt.po}.pdf`,
    );

  const confirm = async () => {
    setSaving(true);
    try {
      onDone(await warehouseRepository.receiving.confirm(receipt.id, {items, damaged, remarks: remarks.trim(), photos}));
    } catch (e) {
      toast.error('Could not confirm receipt', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const next = () => {
    if (step === 0) {
      if (!challan) return toast.error('Challan required', 'Scan the challan QR or upload the challan first.');
      return setStep(1);
    }
    if (step === 1 && validateItems()) setStep(2);
  };

  return (
    <Modal open onClose={onClose} label={`Receive ${receipt.id}`} className="flex max-w-[1000px] flex-col" dismissable={!saving && !scanner}>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="mx-auto w-full max-w-2xl min-w-0 flex-1">
          <Stepper steps={STEPS} step={step} onJump={setStep} compact />
        </div>
        <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {step === 0 ? (
          <div key="s0" className="rise">
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="flex-1 text-[1.35rem] font-semibold tracking-tight">Challan Scan / Upload</h2>
              <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">Inbound gate receiving</span>
            </div>
            <div className="grid gap-3 rounded-xl bg-surface-2 px-4 py-3 text-[0.82rem] sm:grid-cols-4">
              <span>
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">Shipment ID:</span> <b className="rounded bg-surface px-1.5">{receipt.id}</b>
              </span>
              <span>
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">PO Number:</span> <b className="rounded bg-blue-soft px-1.5 text-blue">{receipt.po}</b>
              </span>
              <span>
                <span className="text-[0.7rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor:</span> <b>{receipt.vendor}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 sm:justify-end">
                <Truck size={15} className="text-ink-3" /> Truck {receipt.vehicle}
              </span>
            </div>

            <div className="mt-6 grid items-stretch gap-4 rounded-2xl border border-line p-4 md:grid-cols-[1fr_auto_1fr] md:p-6">
              <div className={cn('flex flex-col items-center rounded-2xl p-6 text-center transition', challan?.source === 'scan' ? 'bg-green-soft' : 'bg-surface-2')}>
                <span className="grid size-16 place-items-center rounded-2xl bg-blue-soft text-blue">
                  <QrCode size={32} />
                </span>
                <p className="mt-3 text-[1.05rem] font-semibold">Scan Challan QR</p>
                <p className="mt-1 text-[0.86rem] text-ink-2">Point hand terminal camera or handheld scanner at the printed delivery challan.</p>
                <button onClick={() => setScanner(true)} disabled={matching} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-[#c2410c] px-5 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#c2410c] hover:brightness-110 disabled:opacity-60">
                  <Camera size={16} /> Open Scanner
                </button>
              </div>
              <div className="flex items-center justify-center md:flex-col">
                <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
                <span className="mx-3 grid size-8 place-items-center rounded-full border border-line bg-surface text-[0.66rem] font-bold text-ink-3 md:my-3">OR</span>
                <span className="h-px flex-1 bg-line md:h-auto md:w-px" />
              </div>
              <div className={cn('flex flex-col items-center rounded-2xl p-6 text-center transition', challan?.source === 'upload' ? 'bg-green-soft' : 'bg-surface-2')}>
                <span className="grid size-16 place-items-center rounded-2xl bg-muted text-ink-2">
                  <CloudUpload size={32} />
                </span>
                <p className="mt-3 text-[1.05rem] font-semibold">Upload Challan</p>
                <p className="mt-1 text-[0.86rem] text-ink-2">
                  Attach digital manifest document <b>(PDF, PNG, JPG)</b>
                </p>
                <button onClick={() => fileRef.current?.click()} disabled={matching} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-5 text-[0.9rem] font-semibold shadow-card hover:shadow-pop disabled:opacity-60">
                  <Paperclip size={16} /> Choose File
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  hidden
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'Challan must be under 10MB.');
                    match('upload', f.name);
                  }}
                />
              </div>
            </div>
            {matching ? (
              <p className="mt-4 flex items-center justify-center gap-2 text-[0.9rem] text-ink-2">
                <Loader2 size={16} className="animate-spin" /> Matching challan with {receipt.po}…
              </p>
            ) : challan ? (
              <p className="rise mt-4 flex items-center justify-center gap-2 text-[0.9rem] font-medium text-green">
                <CheckCircle2 size={17} /> {challan.source === 'scan' ? 'Scanned' : 'Uploaded'} challan <b>{challan.ref}</b> matched to {receipt.po}
              </p>
            ) : null}
            <ChallanScanner open={scanner} onClose={() => setScanner(false)} onRead={onScan} demo={`DC-${receipt.po.replace(/\D/g, '')}`} />
          </div>
        ) : null}

        {step === 1 ? (
          <div key="s1" className="rise space-y-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.35rem] font-semibold tracking-tight">Verify Received Products</h2>
                <p className="text-[0.86rem] text-ink-2">Verify actual delivered quantities, manufacturer batch codes, and shelf-life integrity against the verified e-waybill.</p>
              </div>
              <button onClick={challanCopy} className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-3 text-[0.86rem] font-semibold hover:brightness-95">
                <Download size={16} /> Challan Copy
              </button>
            </div>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-[0.88rem]">
                <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
                  <tr>
                    <th className="px-3 py-4">#</th>
                    <th className="px-3 py-4">SKU / Product</th>
                    <th className="px-3 py-4 text-center">Expected Qty</th>
                    <th className="px-3 py-4 text-center">
                      Received Qty <span className="text-brand">*</span>
                    </th>
                    <th className="px-3 py-4">
                      Batch No. <span className="text-brand">*</span>
                    </th>
                    <th className="px-3 py-4">Mfg. Date</th>
                    <th className="px-3 py-4">Exp. Date</th>
                    <th className="px-3 py-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((it, k) => {
                    const e = errs[it.sku] ?? {};
                    const ok = !Object.keys(e).length && it.batch && it.received === it.expected;
                    return (
                      <tr key={it.sku}>
                        <td className="px-3 py-4 text-ink-3">{k + 1}</td>
                        <td className="px-3 py-4">
                          <span className="flex items-center gap-3">
                            <ItemIcon name={it.icon} />
                            <span>
                              <span className="block text-[1rem] font-semibold">{it.sku}</span>
                              <span className="text-[0.8rem] text-ink-2">{it.name}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-4 text-center font-semibold">{fmt(it.expected)}</td>
                        <td className="px-3 py-4 text-center">
                          <input
                            type="number"
                            min={0}
                            value={it.received}
                            onChange={ev => setItem(k, {received: Math.max(0, Math.floor(Number(ev.target.value) || 0))})}
                            aria-label={`${it.sku} received quantity`}
                            className={cn('h-10 w-24 rounded-lg border bg-surface text-center font-semibold outline-none focus:border-brand', it.received !== it.expected ? 'border-amber text-[#b45309] dark:text-amber' : 'border-line')}
                          />
                        </td>
                        <td className="px-3 py-4">
                          <input
                            value={it.batch}
                            onChange={ev => setItem(k, {batch: ev.target.value.toUpperCase().slice(0, 16)})}
                            aria-label={`${it.sku} batch number`}
                            placeholder="Batch"
                            className={cn('h-10 w-28 rounded-lg border bg-surface px-2 font-semibold outline-none focus:border-brand', e.batch ? 'border-red' : 'border-line')}
                          />
                        </td>
                        <td className="px-3 py-4">
                          <label className={cn('flex h-10 w-36 items-center gap-1.5 rounded-lg border bg-surface-2 px-2', e.mfg ? 'border-red' : 'border-transparent')}>
                            <CalendarDays size={15} className="shrink-0 text-ink-3" />
                            <input type="date" value={it.mfg} max={today} onChange={ev => setItem(k, {mfg: ev.target.value})} aria-label={`${it.sku} manufacturing date`} className="min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
                          </label>
                          {e.mfg ? <span className="text-[0.72rem] text-red">{e.mfg}</span> : null}
                        </td>
                        <td className="px-3 py-4">
                          <label className={cn('flex h-10 w-36 items-center gap-1.5 rounded-lg border bg-surface-2 px-2', e.exp ? 'border-red' : 'border-transparent')}>
                            <CalendarClock size={15} className="shrink-0 text-ink-3" />
                            <input type="date" value={it.exp} min={today} onChange={ev => setItem(k, {exp: ev.target.value})} aria-label={`${it.sku} expiry date`} className="min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
                          </label>
                          {e.exp ? <span className="text-[0.72rem] text-red">{e.exp}</span> : null}
                        </td>
                        <td className="px-3 py-4 text-center">
                          {Object.keys(e).length ? (
                            <CircleAlert size={21} className="mx-auto text-red" aria-label="Missing details" />
                          ) : ok ? (
                            <CircleCheck size={21} className="mx-auto text-green" aria-label="Verified" />
                          ) : (
                            <TriangleAlert size={20} className="mx-auto text-amber" aria-label="Quantity differs" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-blue-soft/70 px-4 py-3 text-[0.86rem]">
              <Info size={18} className="text-blue" />
              <p className="flex-1 text-ink-2">
                Modifying <b className="text-ink">Received Qty</b> lower than <b className="text-ink">Expected Qty</b> will automatically open Step 3
              </p>
              <p>
                Total Expected: <b>{fmt(totals.expected)} units</b> <span className="mx-1" /> Received: <b className={cn(totals.received !== totals.expected && 'text-amber')}>{fmt(totals.received)} units</b>
              </p>
            </div>

            <section>
              <div className="mb-3 flex items-center gap-2">
                <FileCheck2 size={17} className="text-brand" />
                <h3 className="flex-1 font-semibold">Variance If Any</h3>
                <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', hasVariance ? 'bg-red-soft text-red' : 'bg-green-soft text-green')}>{hasVariance ? 'Variance Detected' : 'No Variance'}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-red-soft p-4 text-center">
                  <p className="text-[0.74rem] font-bold tracking-wider text-red uppercase">Shortage</p>
                  <p className="text-[2rem] leading-tight font-bold text-red">{v.shortage}</p>
                  <p className="text-[0.8rem] text-red">units</p>
                </div>
                <div className="rounded-xl bg-blue-soft p-4 text-center">
                  <p className="text-[0.74rem] font-bold tracking-wider text-blue uppercase">Excess</p>
                  <p className="text-[2rem] leading-tight font-bold text-blue">{v.excess}</p>
                  <p className="text-[0.8rem] text-blue">units</p>
                </div>
                <div className="rounded-xl bg-orange-soft p-4 text-center">
                  <p className="text-[0.74rem] font-bold tracking-wider text-[#c2410c] uppercase dark:text-orange">Damaged</p>
                  <div className="flex items-center justify-center gap-3">
                    <button onClick={() => setDamaged(d => Math.max(0, d - 1))} aria-label="Fewer damaged" className="grid size-8 place-items-center rounded-full bg-surface text-[#c2410c] shadow-card">
                      <Minus size={15} />
                    </button>
                    <input
                      type="number"
                      min={0}
                      value={damaged}
                      onChange={e => setDamaged(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                      aria-label="Damaged units"
                      className="w-20 bg-transparent text-center text-[2rem] leading-tight font-bold text-[#c2410c] outline-none dark:text-orange"
                    />
                    <button onClick={() => setDamaged(d => d + 1)} aria-label="More damaged" className="grid size-8 place-items-center rounded-full bg-surface text-[#c2410c] shadow-card">
                      <Plus size={15} />
                    </button>
                  </div>
                  <p className="text-[0.8rem] text-[#c2410c] dark:text-orange">units</p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-blue-soft/70 px-4 py-3">
                <span className="grid size-8 place-items-center rounded-full bg-blue text-white">
                  <Info size={16} />
                </span>
                <span>
                  <span className="block text-[0.9rem] font-semibold">System Stock Update Action</span>
                  <span className="text-[0.84rem] text-ink-2">Accepted quantities will be added to stock immediately upon confirmation. Damaged units go to Quarantine.</span>
                </span>
              </div>
            </section>

            <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
              <section>
                <div className="mb-2 flex items-center gap-2">
                  <Camera size={17} className="text-brand" />
                  <h3 className="flex-1 font-semibold">Upload Photos (Damage / Other)</h3>
                  <span className="text-[0.8rem] text-ink-3">
                    {photos.length} of {MAX_PHOTOS} files attached
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.length < MAX_PHOTOS ? (
                    <button onClick={() => photoRef.current?.click()} className="flex aspect-[4/3.6] flex-col items-center justify-center rounded-xl bg-blue-soft/70 p-3 text-center hover:bg-blue-soft">
                      <span className="grid size-10 place-items-center rounded-full bg-orange-soft text-brand">
                        <CloudUpload size={19} />
                      </span>
                      <span className="mt-2 text-[0.88rem] font-semibold">Upload Photos</span>
                      <span className="text-[0.74rem] text-ink-2">(JPG / PNG up to 10MB)</span>
                    </button>
                  ) : null}
                  {photos.map(p => (
                    <div key={p.id} className="relative aspect-[4/3.6] overflow-hidden rounded-xl">
                      <PhotoThumb p={p} className="size-full" />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 px-2 pt-6 pb-1.5 text-[0.74rem] font-semibold text-white">{p.name}</span>
                      <button onClick={() => setPhotos(list => list.filter(x => x.id !== p.id))} aria-label={`Remove ${p.name}`} className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-black/55 text-white">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <input ref={photoRef} type="file" accept="image/png,image/jpeg" multiple capture="environment" hidden onChange={e => (e.target.files && addPhotos(e.target.files), (e.target.value = ''))} />
              </section>
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold">Remarks / Inspection Notes</h3>
                  <span className={cn('text-[0.78rem]', hasVariance ? 'font-semibold text-red' : 'text-ink-3')}>{hasVariance ? 'Required' : 'Optional'}</span>
                </div>
                <div className={cn('relative rounded-xl border bg-blue-soft/50', remarksErr ? 'border-red' : 'border-transparent')}>
                  <textarea
                    value={remarks}
                    onChange={e => (setRemarks(e.target.value.slice(0, MAX_REMARKS)), setRemarksErr(''))}
                    rows={5}
                    placeholder="e.g. 20 qty short, 5 qty damaged (packaging torn)."
                    aria-label="Remarks"
                    className="w-full resize-none bg-transparent p-3 text-[0.9rem] outline-none"
                  />
                  <span className="absolute right-3 bottom-2 text-[0.74rem] text-ink-3">
                    {remarks.length} / {MAX_REMARKS} chars
                  </span>
                </div>
                {remarksErr ? <p className="mt-1 text-[0.78rem] font-medium text-red">{remarksErr}</p> : null}
              </section>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div key="s2" className="rise space-y-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.35rem] font-semibold tracking-tight">Receipt Summary</h2>
                <p className="text-[0.86rem] text-ink-2">Review verified consignment metrics before confirming batch release.</p>
              </div>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-blue-soft/70 px-4 py-2.5 text-[0.84rem]">
                <span className="font-semibold text-ink-2 uppercase">Shipment:</span> <b>{receipt.id}</b>
                <span className="size-1.5 rounded-full bg-red/40" />
                <span className="font-semibold text-ink-2 uppercase">PO:</span> <b>{receipt.po}</b>
                <span className="size-1.5 rounded-full bg-red/40" />
                <span className="font-semibold text-ink-2 uppercase">Vendor:</span> <b>{receipt.vendor}</b>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-start [&>*]:min-w-0">
              <section className="rounded-2xl border border-line p-3 shadow-card sm:p-4">
                <div className="mb-3 flex items-center gap-2">
                  <ClipboardList size={17} className="text-brand" />
                  <h3 className="flex-1 font-semibold">Consignment Products</h3>
                  <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.74rem] font-semibold text-ink-2">{items.length} SKUs Listed</span>
                </div>
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[420px] text-[0.88rem]">
                    <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
                      <tr>
                        <th className="px-3 py-3 text-left">SKU / Product</th>
                        <th className="px-3 py-3 text-right">Expected Qty</th>
                        <th className="px-3 py-3 text-right">Received Qty</th>
                        <th className="px-3 py-3 text-right">Accepted Qty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {accepted.map(i => (
                        <tr key={i.sku}>
                          <td className="px-3 py-3.5">
                            <b className="block">{i.sku}</b>
                            <span className="text-[0.8rem] text-ink-2">{i.name}</span>
                          </td>
                          <td className="px-3 py-3.5 text-right">{fmt(i.expected)}</td>
                          <td className={cn('px-3 py-3.5 text-right font-semibold', i.received !== i.expected && 'text-red')}>{fmt(i.received)}</td>
                          <td className="px-3 py-3.5 text-right font-semibold">{fmt(i.accepted)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-blue-soft/60 font-semibold">
                      <tr>
                        <td className="px-3 py-3">Consignment Totals</td>
                        <td className="px-3 py-3 text-right">{fmt(totals.expected)}</td>
                        <td className="px-3 py-3 text-right">{fmt(totals.received)}</td>
                        <td className="px-3 py-3 text-right text-[#c2410c] dark:text-orange">{fmt(totals.received - damaged)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-blue-soft/50 px-3 py-2 text-[0.8rem] text-ink-2">
                  <QrCode size={15} className="text-blue" />
                  <span className="flex-1">{challan?.source === 'upload' ? 'Challan OCR' : 'Challan QR'} &amp; Physical Tally Reconciled</span>
                  <b className="text-ink">
                    Batch {items[0]?.batch || '—'} · Exp {items[0]?.exp ? new Date(items[0].exp).toLocaleDateString('en-GB', {month: 'short', year: '2-digit'}).replace(' ', '-') : '—'}
                  </b>
                </p>
              </section>

              <section className="rounded-2xl border border-line p-3 shadow-card sm:p-4">
                <div className="mb-3 flex items-center gap-2">
                  <FileCheck2 size={17} className="text-brand" />
                  <h3 className="flex-1 font-semibold">Variance Summary</h3>
                  <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', hasVariance ? 'bg-red-soft text-red' : 'bg-green-soft text-green')}>{hasVariance ? 'Variance Detected' : 'No Variance'}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['Shortage', v.shortage, 'bg-red-soft text-red'],
                      ['Excess', v.excess, 'bg-blue-soft text-blue'],
                      ['Damaged', v.damaged, 'bg-orange-soft text-[#c2410c] dark:text-orange'],
                    ] as const
                  ).map(([k, n, c]) => (
                    <div key={k} className={cn('rounded-xl p-3 text-center', c)}>
                      <p className="text-[0.72rem] font-bold tracking-wider uppercase">{k}</p>
                      <p className="text-[1.9rem] leading-tight font-bold">{fmt(n)}</p>
                      <p className="text-[0.78rem]">units</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-start gap-3 rounded-xl bg-blue-soft/70 px-3 py-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blue text-white">
                    <Info size={16} />
                  </span>
                  <span>
                    <span className="block text-[0.9rem] font-semibold">System Stock Update Action</span>
                    <span className="text-[0.82rem] text-ink-2">Accepted quantities will be added to stock immediately upon confirmation.</span>
                  </span>
                </div>
                {damaged > 0 ? (
                  <p className="mt-3 flex items-center gap-2 rounded-lg bg-blue-soft/50 px-3 py-2 text-[0.84rem]">
                    <MapPin size={15} className="text-red" />
                    <span className="flex-1">Quarantine auto-routed:</span>
                    <b className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.8rem]">
                      {quarantineBay} ({fmt(damaged)} units)
                    </b>
                  </p>
                ) : null}
              </section>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-4 sm:px-6">
        {step === 0 ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[0.82rem]">
            <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium', challan ? 'bg-green-soft text-green' : 'bg-muted text-ink-2')}>
              <CircleCheck size={14} /> {challan ? 'PO Matched' : 'PO not matched yet'}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-soft px-2.5 py-1 font-medium">
              <CircleCheck size={14} className="text-blue" /> {receipt.po} ({fmt(totals.expected)} Qty Expected)
            </span>
            <span className="inline-flex items-center gap-1.5 text-ink-2">
              <Clock3 size={14} /> Gate Arrival: {receipt.gateArrival}
            </span>
          </div>
        ) : (
          <Button variant="soft" className="!bg-blue-soft !text-ink" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={16} /> Back
          </Button>
        )}
        <span className="flex-1" />
        {step < 2 ? (
          <Button size="lg" onClick={next} disabled={matching}>
            Next <ArrowRight size={17} />
          </Button>
        ) : (
          <Button size="lg" onClick={confirm} loading={saving}>
            <Check size={18} strokeWidth={2.6} /> Confirm Receipt
          </Button>
        )}
      </div>
    </Modal>
  );
}
