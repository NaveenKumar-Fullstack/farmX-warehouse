'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, CircleAlert, Info, PackagePlus, QrCode, Settings2, Truck, X} from 'lucide-react';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Crumbs, FlowSteps, Panel} from '@/components/inbound/InboundParts';
import {useClickAway} from '@/components/ui/Dropdown';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {MOCK_PACK_LEVELS, type PackLevel, type QrProduct} from '@/mocks/inbound.mock';
import {inboundRepository, type GeneratedRun} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const QR_STEPS = [{label: 'Select Products', href: '/qr-label'}, {label: 'Label Hierarchy', href: '/qr-label'}, {label: 'Generate QR'}, {label: 'Print Preview'}, {label: 'Complete'}] as const;
type Line = QrProduct & {on: boolean; qty: number};

/** Labels per level for a unit count, following the pack hierarchy (10 units/case, 5 cases/carton, 10 cartons/pallet). */
function labelCounts(units: number): Record<PackLevel, number> {
  const cases = Math.ceil(units / 10);
  const cartons = Math.ceil(cases / 5);
  return {unit: units, case: cases, carton: cartons, pallet: Math.ceil(cartons / 10)};
}

const Box = ({on}: {on: boolean}) => (
  <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border', on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>{on ? <Check size={13} strokeWidth={3} /> : null}</span>
);

/** Figma W7.03 "Generate QR". */
export default function GenerateQrPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.qrSession);
  const [lines, setLines] = useState<Line[]>([]);
  const [levels, setLevels] = useState<PackLevel[]>(['pallet', 'carton', 'unit']);
  const [format, setFormat] = useState('');
  const [content, setContent] = useState<string[]>([]);
  const [prefix, setPrefix] = useState('');
  const [start, setStart] = useState('');
  const [regen, setRegen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<GeneratedRun | null>(null);
  const [success, setSuccess] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const addRef = useClickAway<HTMLDivElement>(addOpen, () => setAddOpen(false));
  const s = res.data;
  useEffect(() => {
    if (!s || lines.length) return;
    setLines(s.products.map(p => ({...p, on: true, qty: p.received})));
    setFormat(s.formats[0]!);
    setContent(s.content.map(c => c.id));
    setPrefix(s.prefix);
    setStart(s.start);
  }, [s, lines.length]);

  const sel = lines.filter(l => l.on);
  const units = sel.reduce((t, l) => t + (l.qty || 0), 0);
  const counts = useMemo(() => labelCounts(units), [units]);
  const total = levels.reduce((t, l) => t + counts[l], 0);
  const dupes = s ? sel.filter(l => s.duplicateBatches.includes(l.batch)).map(l => l.batch) : [];
  const qtyErr = sel.find(l => !Number.isInteger(l.qty) || l.qty < 1 || l.qty > l.received);
  const startErr = !/^\d{6}$/.test(start);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!s || !lines.length) return <PageSkeleton />;

  const ask = () => {
    if (!sel.length) return toast.error('Select at least one product');
    if (!levels.length) return toast.error('Pick a packaging level');
    if (qtyErr) return toast.error('Check label quantity', `${qtyErr.name}: 1 – ${qtyErr.received} ${qtyErr.uom.toLowerCase()}.`);
    if (!prefix.trim() || startErr) return toast.error('Check label series', 'Prefix is required and the start sequence must be 6 digits.');
    if (dupes.length && !regen) return toast.error('Duplicate batch', `Labels already exist for ${dupes.join(', ')}. Regenerate or deselect it.`);
    setConfirm(true);
  };
  const generate = async () => {
    setBusy(true);
    try {
      const byLevel = Object.fromEntries(MOCK_PACK_LEVELS.map(l => [l.id, levels.includes(l.id) ? counts[l.id] : 0])) as Record<PackLevel, number>;
      const run = await inboundRepository.generateLabels({total, byLevel, products: sel.length, units, prefix: prefix.trim(), start}, sel);
      setDone(run);
      setConfirm(false);
      setSuccess(true);
    } catch (e) {
      toast.error('Generation failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const upd = (sku: string, p: Partial<Line>) => setLines(ls => ls.map(l => (l.sku === sku ? {...l, ...p} : l)));
  const extra = s.extra.filter(e => !lines.some(l => l.sku === e.sku));

  return (
    <div className="rise space-y-5">
      <Crumbs items={[{label: 'Warehouse', href: '/inbound'}, {label: 'QR Labels', href: '/qr-label'}, {label: 'Generate QR (W7.03)'}]} />
      {done ? (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-green/30 bg-green-soft/70 px-4 py-3 text-[0.92rem]">
          <Check size={18} className="text-green" />
          <p className="min-w-0 flex-1">
            <b>QR labels generated successfully</b> — {fmt(done.total)} QR codes created for {done.cn}.
          </p>
          <button onClick={() => setDone(null)} aria-label="Dismiss" className="text-green">
            <X size={16} />
          </button>
        </div>
      ) : null}
      {dupes.length && !regen ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-red/30 bg-red-soft/70 px-4 py-3 text-[0.92rem]">
          <CircleAlert size={18} className="text-red" />
          <p className="min-w-0 flex-1">
            <b className="text-red">Duplicate QR found:</b> QR already exists for Batch {dupes.join(', ')}. Use a new batch or regenerate.
          </p>
          <button onClick={() => setRegen(true)} className="rounded-lg border border-red/40 px-3 py-1 text-[0.84rem] font-semibold text-red hover:bg-red-soft">
            Regenerate
          </button>
        </div>
      ) : null}

      <div className="flex items-center gap-3">
        <span className="brand-gradient grid size-10 place-items-center rounded-xl text-white">
          <QrCode size={21} />
        </span>
        <div>
          <h1 className="text-[1.6rem] leading-tight font-semibold tracking-tight">Generate QR</h1>
          <p className="text-[0.9rem] text-ink-2">Create unique QR labels linked to SKU, batch, CN and expiry.</p>
        </div>
      </div>
      <FlowSteps steps={QR_STEPS} current={done ? 3 : 2} />

      <Panel className="flex flex-wrap items-center gap-x-10 gap-y-3 !py-4">
        <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
          <Truck size={18} />
        </span>
        {[
          ['Consignment (CN)', s.cn, true],
          ['PO No.', s.po, true],
          ['Vendor', s.vendor],
          ['Received On', s.receivedOn],
        ].map(([k, v, mono]) => (
          <div key={String(k)}>
            <p className="text-[0.76rem] text-ink-2">{k}</p>
            <p className={cn('font-semibold', mono && 'font-mono text-[0.92rem]')}>{v}</p>
          </div>
        ))}
        <span className="ml-auto rounded-full bg-amber-soft px-3 py-1 text-[0.8rem] font-semibold text-amber">{done ? 'Labelled' : 'Labeling'}</span>
      </Panel>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_314px] xl:items-start [&>*]:min-w-0">
        <div className="space-y-5">
          <Panel>
            <div className="mb-4 flex items-center gap-3">
              <h2 className="flex-1 text-[1.1rem] font-semibold">Selected Products ({sel.length})</h2>
              <div ref={addRef} className="relative">
                <button disabled={!extra.length} onClick={() => setAddOpen(o => !o)} aria-expanded={addOpen} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[0.82rem] font-medium hover:border-brand disabled:opacity-40">
                  <PackagePlus size={14} /> Add Product
                </button>
                {addOpen ? (
                  <ul className="rise absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
                    {extra.map(e => (
                      <li key={e.sku}>
                        <button onClick={() => (setLines(ls => [...ls, {...e, on: true, qty: e.received}]), setAddOpen(false))} className="w-full rounded-xl px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                          <b className="block">{e.name}</b>
                          <span className="text-[0.78rem] text-ink-3">
                            {e.sku} · {e.batch} · {e.received} {e.uom}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[600px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 text-[0.84rem] font-semibold text-ink-2">
                  <tr>
                    <th className="w-12 px-3 py-3">
                      <button onClick={() => setLines(ls => ls.map(l => ({...l, on: !sel.length || sel.length < ls.length})))} aria-label="Select all">
                        <Box on={sel.length === lines.length} />
                      </button>
                    </th>
                    <th className="px-3 py-3">Product (SKU)</th>
                    <th className="px-3 py-3">Batch</th>
                    <th className="px-3 py-3">Expiry</th>
                    <th className="px-3 py-3">Received Qty</th>
                    <th className="px-3 py-3">Label Qty (Units)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {lines.map(l => {
                    const bad = l.on && (l.qty < 1 || l.qty > l.received || !Number.isInteger(l.qty));
                    return (
                      <tr key={l.sku} className={cn(!l.on && 'opacity-55')}>
                        <td className="px-3 py-3">
                          <button onClick={() => upd(l.sku, {on: !l.on})} aria-label={`Select ${l.name}`} aria-pressed={l.on}>
                            <Box on={l.on} />
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <b className="block">{l.name}</b>
                          <span className="font-mono text-[0.76rem] text-ink-3">{l.sku}</span>
                        </td>
                        <td className={cn('px-3 py-3 font-mono', s.duplicateBatches.includes(l.batch) && !regen && 'text-red')}>{l.batch}</td>
                        <td className="px-3 py-3">{l.expiry}</td>
                        <td className="px-3 py-3">
                          {l.received} {l.uom}
                        </td>
                        <td className="px-3 py-3">
                          <span className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={l.received}
                              value={Number.isNaN(l.qty) ? '' : l.qty}
                              onChange={e => upd(l.sku, {qty: e.target.valueAsNumber})}
                              disabled={!l.on}
                              aria-label={`Label quantity for ${l.name}`}
                              className={cn('h-9 w-20 rounded-lg border bg-surface text-center outline-none focus:border-brand', bad ? 'border-red' : 'border-line')}
                            />
                            <span className="text-[0.78rem] text-ink-3">{l.uom}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <h2 className="mb-4 text-[1.1rem] font-semibold">Packaging Level &amp; QR Quantity</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {MOCK_PACK_LEVELS.map(l => {
                const on = levels.includes(l.id);
                return (
                  <button key={l.id} onClick={() => setLevels(v => (on ? v.filter(x => x !== l.id) : [...v, l.id]))} aria-pressed={on} className={cn('flex items-center gap-2 rounded-xl border p-3.5 text-left transition', on ? 'border-brand bg-orange-soft/40 shadow-[0_0_0_1px_var(--brand)]' : 'border-line hover:border-line-strong')}>
                    <span className="min-w-0 flex-1">
                      <b className="block text-[0.92rem]">{l.label}</b>
                      <span className="text-[0.78rem] text-ink-2">{l.hint}</span>
                    </span>
                    <Box on={on} />
                  </button>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface-2/60 p-4 text-center sm:grid-cols-5">
              <div>
                <p className="text-[0.78rem] text-ink-2">Total QR to Generate</p>
                <p className="text-[1.4rem] font-bold text-brand">{fmt(total)}</p>
              </div>
              {(['pallet', 'carton', 'case', 'unit'] as const).map(l => (
                <div key={l}>
                  <p className="text-[0.78rem] text-ink-2 capitalize">{l} Labels</p>
                  <p className="text-[1.25rem] font-semibold">{levels.includes(l) ? fmt(counts[l]) : '–'}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <Panel className="space-y-4">
          <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
            <Settings2 size={18} className="text-brand" /> QR Generation Settings
          </h2>
          <div>
            <label htmlFor="qr-format" className="mb-1.5 block text-[0.84rem] font-semibold">
              QR Format
            </label>
            <select id="qr-format" value={format} onChange={e => setFormat(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand">
              {s.formats.map(f => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <p className="mb-2 text-[0.84rem] font-semibold">QR Content</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-2">
              {s.content.map(c => {
                const on = content.includes(c.id);
                return (
                  <button key={c.id} onClick={() => setContent(v => (on ? v.filter(x => x !== c.id) : [...v, c.id]))} aria-pressed={on} className="flex items-start gap-2 text-left text-[0.8rem]">
                    <Box on={on} /> {c.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label htmlFor="qr-prefix" className="mb-1.5 block text-[0.84rem] font-semibold">
              Label Series (Prefix)
            </label>
            <input id="qr-prefix" value={prefix} onChange={e => setPrefix(e.target.value.toUpperCase())} className={cn('h-10 w-full rounded-lg border bg-surface px-3 font-mono text-[0.88rem] outline-none focus:border-brand', prefix.trim() ? 'border-line' : 'border-red')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="qr-start" className="mb-1.5 block text-[0.84rem] font-semibold">
                Start Sequence
              </label>
              <input id="qr-start" inputMode="numeric" value={start} onChange={e => setStart(e.target.value.replace(/\D/g, '').slice(0, 6))} className={cn('h-10 w-full rounded-lg border bg-surface px-3 font-mono text-[0.88rem] outline-none focus:border-brand', startErr ? 'border-red' : 'border-line')} />
            </div>
            <div>
              <p className="mb-1.5 text-[0.84rem] font-semibold">Total Labels</p>
              <p className="flex h-10 items-center rounded-lg border border-line bg-surface-2 px-3 font-mono text-[0.88rem]">{fmt(total)}</p>
            </div>
          </div>
          <p className="flex gap-2 rounded-xl border border-amber/30 bg-amber-soft/60 p-3 text-[0.8rem] font-medium text-amber">
            <Info size={16} className="shrink-0" /> QR will be unique and linked with selected SKU, batch, CN and expiry.
          </p>
          {confirm ? (
            <div className="pop-in rounded-2xl border border-line bg-surface p-4 shadow-pop">
              <div className="flex items-center gap-2">
                <QrCode size={18} className="text-brand" />
                <b className="flex-1 text-[0.95rem]">Generate {fmt(total)} QR Labels?</b>
                <button onClick={() => setConfirm(false)} aria-label="Close">
                  <X size={15} className="text-ink-3" />
                </button>
              </div>
              <p className="mt-2 text-[0.8rem] text-ink-2">
                You are about to generate QR labels for {sel.length} products under {s.cn}.
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-2.5 text-[0.76rem]">
                <div>
                  <dt className="text-ink-2">Products:</dt>
                  <dd className="font-semibold">{sel.length}</dd>
                </div>
                <div>
                  <dt className="text-ink-2">Packaging:</dt>
                  <dd className="font-semibold capitalize">{levels.join(', ')}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-brand">Total QR:</dt>
                  <dd className="font-semibold text-brand">{fmt(total)}</dd>
                </div>
              </dl>
              <div className="mt-3 flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setConfirm(false)}>
                  Cancel
                </Button>
                <Button size="sm" loading={busy} onClick={generate}>
                  <Check size={14} /> Generate
                </Button>
              </div>
            </div>
          ) : null}
        </Panel>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => router.push('/qr-label')}>
          <ArrowLeft size={16} /> Back
        </Button>
        <span className="flex-1" />
        <Button variant="outline" onClick={() => router.push('/qr-label')}>
          Cancel
        </Button>
        {done ? (
          <Button onClick={() => router.push('/qr-label/print')}>Continue to Print Preview</Button>
        ) : (
          <Button onClick={ask}>
            <QrCode size={16} /> Generate QR
          </Button>
        )}
      </div>
      <p className="text-[0.78rem] font-medium text-ink-2">FarmX · W7 Warehouse QR Labeling prototype · Illustrative data · Warehouse selection is a visual context; no live stock or backend operations.</p>

<Modal open={success && !!done} onClose={() => setSuccess(false)} label="QR labels generated" className="max-w-[640px]">
        {done ? (
          <>
            <div className="relative bg-gradient-to-b from-green-soft/80 to-surface px-6 pt-8 pb-6 text-center">
              <ModalClose onClick={() => setSuccess(false)} className="absolute top-3 right-3" />
              <span className="mx-auto grid size-20 place-items-center rounded-full bg-green text-white ring-8 ring-green/15">
                <Check size={36} strokeWidth={3} />
              </span>
              <h2 className="mt-4 text-[clamp(1.35rem,3vw,1.85rem)] font-semibold tracking-tight">QR Labels Generated Successfully!</h2>
              <p className="mt-1 text-ink-2">
                Labels for <b className="text-ink">{done.cn}</b> have been created.
              </p>
            </div>
            <div className="border-t border-line px-5 py-5 sm:px-8">
              <div className="rounded-2xl border border-line bg-surface-2/60 p-4 sm:p-5">
                <p className="border-b border-line pb-3 text-[0.82rem] font-semibold tracking-wider uppercase">Generation Summary</p>
                <dl className="mt-3 grid grid-cols-[minmax(0,10rem)_auto_minmax(0,1fr)] gap-x-3 gap-y-3 text-[0.92rem]">
                  {(
                    [
                      ['Consignment No.', done.cn],
                      ['Product / SKU', sel.map(l => `${l.sku} (${l.name})`).join(', ')],
                      ['Batch No.', [...new Set(sel.map(l => l.batch))].join(', ')],
                      ['Labels Generated', MOCK_PACK_LEVELS.filter(l => done.byLevel[l.id]).map(l => `${l.label} – ${fmt(done.byLevel[l.id])}`).join('  |  ')],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-ink-2">{k}</dt>
                      <span className="text-ink-2">:</span>
                      <dd className="font-medium break-words">{v}</dd>
                    </div>
                  ))}
                  <dt className="text-ink-2">Status</dt>
                  <span className="text-ink-2">:</span>
                  <dd>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-green/30 bg-green-soft px-3 py-0.5 text-[0.84rem] font-medium text-green">
                      <span className="size-1.5 rounded-full bg-green" /> Generated
                    </span>
                  </dd>
                </dl>
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-3">
                <Button variant="outline" onClick={() => router.push('/qr-label?tab=generated')}>
                  View Generated Labels
                </Button>
                <Button onClick={() => router.push('/qr-label/print')}>
                  Proceed to Print <ArrowRight size={16} />
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </Modal>

      <Panel>
        <h2 className="text-[1.25rem] font-semibold">QR traceability details</h2>
        <p className="mt-2 text-[0.95rem]">Each unit QR carries the consignment reference, manufacturer details and uploaded COA reference alongside SKU, batch and expiry.</p>
        <p className="mt-2 text-[0.9rem] text-ink-2">Consignment · Manufacturer · COA document / upload reference · SKU · Batch · Expiry</p>
      </Panel>
    </div>
  );
}
