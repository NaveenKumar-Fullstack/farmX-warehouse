'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowLeft, Box, Calendar, Check, CircleCheck, Clock, Copy, Download, Eye, FileText, Paperclip, PlayCircle, Printer, ShieldCheck, Truck, User, X} from 'lucide-react';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {PTag, pbtn} from '@/components/pickpack/PickKit';
import {Modal} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchExecRepository as repo, type GatePassData} from '@/repositories/dispatch-exec.repository';

export default function GatePassPage() {
  const {status, data, error, retry} = useResource(repo.gatePass);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <GatePass data={data} />;
}

type Doc = GatePassData['docs'][number];

function GatePass({data}: {data: GatePassData}) {
  const router = useRouter();
  const {pass, items} = data;
  const [checks, setChecks] = useState(data.checks);
  const [preview, setPreview] = useState<Doc | null>(null);
  const [busy, setBusy] = useState(false);
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const totalWt = items.reduce((s, i) => s + i.weight, 0);
  const allChecked = checks.every(Boolean);
  const statusLabel = data.status === 'Cleared' ? 'Cleared' : allChecked ? 'Verified' : 'Pending';

  const toggle = (i: number) => {
    const next = checks.map((c, j) => (j === i ? !c : c));
    setChecks(next);
    repo.saveGateChecks(next).catch((e: Error) => toast.error('Could not save verification', e.message));
  };

  const copySeal = async () => {
    try {
      await navigator.clipboard.writeText(data.seal);
      toast.success('Seal number copied', data.seal);
    } catch {
      toast.error('Copy failed', 'Clipboard access is blocked in this browser.');
    }
  };

  const download = (d: Doc) => {
    const rows = [
      ['Document', d.name],
      ['File', d.file],
      ['Gate Pass No.', pass.no],
      ['Dispatch Batch', pass.batch],
      ['Date', pass.date],
      ['Vehicle', pass.vehicle.no],
      ['Driver', pass.driver.name],
      ['Seal Number', data.seal],
      [],
      ['SKU', 'Description', 'Packing', 'Quantity (bags)', 'Total Weight (MT)'],
      ...items.map(i => [i.sku, i.desc, i.packing, String(i.qty), i.weight.toFixed(2)]),
      ['', 'Total Loaded', '', String(totalQty), totalWt.toFixed(2)],
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = d.file.replace(/\.pdf$/i, '.csv');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Download started', a.download);
  };

  const startTracking = async () => {
    if (!allChecked) {
      toast.error('Gate verification incomplete', `Tick all ${checks.length} gate verification checks before starting live tracking.`);
      return;
    }
    setBusy(true);
    try {
      await repo.startTracking(checks);
      toast.success('Vehicle released', `${pass.vehicle.no} cleared the outbound gate. Live tracking started.`);
      router.push(DR.tracking);
    } catch (e) {
      toast.error('Could not start tracking', (e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.13 Outward Gate Pass'}]}
        icon={
          <span className="grid size-7 place-items-center rounded-lg bg-orange-soft">
            <FileText size={16} fill="currentColor" />
          </span>
        }
        title="Outward Gate Pass"
        subtitle="Generate, verify and release the outward gate pass for the dispatched vehicle."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Gate pass document */}
        <section className="min-w-0 rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
            <Box size={17} className="text-ink-2" />
            <h2 className="text-[1rem] font-semibold">Gate Pass (Outward)</h2>
            <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.8rem] font-bold text-brand">{pass.no}</span>
            <span className="flex-1" />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-green/40 bg-green-soft px-3 py-1 text-[0.8rem] font-semibold text-[#128a5c]">
              <CircleCheck size={14} className="fill-green text-white" /> Dispatch Approved
            </span>
          </div>

          <div className="mt-5 flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-2.5 text-[1.3rem] font-bold">
                <Truck size={22} className="text-brand" fill="currentColor" /> Outward Gate Pass
              </h3>
              <p className="mt-0.5 text-[0.84rem] text-ink-2">Dispatch of finished goods from {pass.from}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
                <Box size={17} />
              </span>
              <div className="leading-tight">
                <p className="text-[0.92rem] font-bold">FarmX</p>
                <p className="text-[0.6rem] font-semibold tracking-[0.12em] text-ink-3">WAREHOUSE</p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-muted/30 px-4 py-4 md:grid-cols-[1fr_1fr_1.5fr_auto]">
            <Meta k="Gate Pass No." v={pass.no} />
            <Meta k="Dispatch Batch" v={pass.batch} />
            <Meta
              k="Gate Pass Date"
              v={
                <span className="inline-flex items-center gap-1.5 text-[0.86rem]">
                  <Calendar size={13} className="text-ink-2" /> {pass.date}
                </span>
              }
            />
            <div>
              <p className="text-[0.74rem] text-ink-2">Status</p>
              <span className={cn('mt-1.5 inline-flex items-center gap-1 rounded-lg border px-3 py-1 text-[0.76rem] font-semibold', statusLabel === 'Pending' ? 'border-brand/40 bg-orange-soft text-brand' : 'border-green/40 bg-green-soft text-[#128a5c]')}>
                {statusLabel === 'Pending' ? <Clock size={11} /> : <Check size={11} strokeWidth={3} />} {statusLabel}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[138px_minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-brand/20 p-3 text-center">
              <QrCode seed={`${pass.no}|${pass.batch}|${data.seal}`} />
              <p className="mt-2 text-[0.72rem] leading-tight text-ink-2">
                Scan to Verify
                <br />
                Gate Pass
              </p>
            </div>
            <InfoCard icon={<Truck size={15} fill="currentColor" />} title="Vehicle Details">
              <Row k="Vehicle No." v={pass.vehicle.no} />
              <Row k="Vehicle Type" v={pass.vehicle.type} />
              <Row k="Capacity" v={pass.vehicle.capacity} />
              <Row k="Transporter" v={pass.vehicle.transporter} />
            </InfoCard>
            <InfoCard icon={<User size={15} />} title="Driver Details">
              <Row k="Driver Name" v={pass.driver.name} />
              <Row
                k="Mobile No."
                v={
                  <a href={`tel:${pass.driver.mobile.replace(/\s/g, '')}`} className="hover:text-brand">
                    <span className="text-brand">✆</span> {pass.driver.mobile}
                  </a>
                }
              />
              <Row k="License No." v={pass.driver.license} />
              <Row k="ID Proof" v={pass.driver.idProof} />
            </InfoCard>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Box size={16} className="text-brand" />
            <h3 className="flex-1 text-[0.95rem] font-bold">Loaded Items Summary</h3>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.78rem] font-semibold text-brand">Total: {items.length} SKUs</span>
          </div>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[560px] text-left text-[0.84rem]">
              <thead className="bg-muted/50 text-[0.7rem] font-semibold tracking-wider text-ink-2 uppercase">
                <tr>
                  <th className="px-3 py-3 font-semibold">SKU</th>
                  <th className="py-3 font-semibold">Description</th>
                  <th className="py-3 font-semibold">Packing</th>
                  <th className="py-3 text-right font-semibold">Quantity</th>
                  <th className="px-3 py-3 text-right font-semibold">Total Weight</th>
                </tr>
              </thead>
              <tbody>
                {items.map(i => (
                  <tr key={i.sku} className="border-t border-line">
                    <td className="px-3 py-3.5">
                      <span className="flex items-center gap-2 font-bold">
                        <span className="grid size-6 place-items-center rounded border border-line bg-[#fffbe8] text-[0.75rem]" aria-hidden>
                          {i.emoji}
                        </span>
                        {i.sku}
                      </span>
                    </td>
                    <td className="py-3.5">{i.desc}</td>
                    <td className="py-3.5 text-ink-2">{i.packing}</td>
                    <td className="py-3.5 text-right font-semibold">{fmt(i.qty)} bags</td>
                    <td className="px-3 py-3.5 text-right font-semibold">{i.weight.toFixed(2)} MT</td>
                  </tr>
                ))}
                <tr className="border-t border-line bg-muted/40 font-bold">
                  <td colSpan={3} className="py-3 pr-3 text-right">
                    Total Loaded
                  </td>
                  <td className="bg-orange-soft py-3 text-right text-brand">{fmt(totalQty)} bags</td>
                  <td className="bg-orange-soft px-3 py-3 text-right text-brand">{totalWt.toFixed(2)} MT</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-line p-4">
              <p className="flex items-center gap-2 text-[0.86rem] font-bold">
                <ShieldCheck size={15} className="text-brand" /> Seal &amp; Security
              </p>
              <div className="mt-3 flex items-center justify-between gap-3">
                <span className="text-[0.84rem] text-ink-2">Seal Number</span>
                <button type="button" onClick={copySeal} title="Copy seal number" className="inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-orange-soft px-3 py-1.5 text-[0.86rem] font-bold text-brand hover:bg-brand hover:text-white">
                  {data.seal} <Copy size={13} />
                </button>
              </div>
            </div>
            <div className="rounded-2xl border border-line p-4">
              <p className="flex items-center gap-2 text-[0.86rem] font-bold">
                <FileText size={15} className="text-brand" /> Outbound Checkpoint Notes
              </p>
              <p className="mt-2 text-[0.82rem] leading-relaxed text-ink-2">{pass.notes}</p>
            </div>
          </div>
        </section>

        {/* Right column */}
        <div className="space-y-5">
          <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-[1rem] font-bold">
              <Paperclip size={16} className="text-brand" /> Documents Attached ({data.docs.length})
            </h2>
            <div className="mt-4 space-y-3">
              {data.docs.map(d => (
                <div key={d.name} className="flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                    <FileText size={15} fill="currentColor" className="text-brand" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.82rem] font-bold">{d.name}</p>
                    <p className="truncate text-[0.68rem] text-ink-3">
                      {d.file} • {d.size}
                    </p>
                  </div>
                  <button type="button" onClick={() => setPreview(d)} aria-label={`Preview ${d.name}`} className="grid size-7 shrink-0 place-items-center rounded-lg border border-line text-brand hover:border-brand">
                    <Eye size={14} />
                  </button>
                  <button type="button" onClick={() => download(d)} aria-label={`Download ${d.name}`} className="grid size-7 shrink-0 place-items-center rounded-lg border border-line text-brand hover:border-brand">
                    <Download size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-[1rem] font-bold">
              <ShieldCheck size={16} className="text-brand" /> Gate Verification
            </h2>
            <div className="mt-3 space-y-2.5">
              {data.checkLabels.map((c, i) => (
                <label key={c} className="flex cursor-pointer items-center gap-2.5 text-[0.84rem]">
                  <input type="checkbox" checked={checks[i]} onChange={() => toggle(i)} className="peer sr-only" />
                  <span className={cn('grid size-4 place-items-center rounded-full border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand', checks[i] ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface')}>{checks[i] ? <Check size={10} strokeWidth={3.5} /> : null}</span>
                  <span className={checks[i] ? 'text-ink' : 'text-ink-2'}>{c}</span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-[0.74rem] text-ink-3">
              {checks.filter(Boolean).length} of {checks.length} checks complete
            </p>
          </section>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-6 print:hidden">
        <button type="button" onClick={() => router.push(DR.scanOut)} className={pbtn('outline-orange', 'h-10 text-[0.84rem]')}>
          <ArrowLeft size={15} /> Back to Scan-out
        </button>
        <button type="button" onClick={() => window.print()} className={pbtn('white', 'h-10 text-[0.84rem]')}>
          <Printer size={15} /> Print Gate Pass
        </button>
        <span className="flex-1" />
        <button type="button" onClick={startTracking} disabled={busy} title={allChecked ? undefined : 'Complete all gate verification checks'} className={pbtn('orange', cn('h-10 w-full text-[0.84rem] sm:w-[200px]', !allChecked && 'opacity-70'))}>
          <PlayCircle size={16} /> {busy ? 'Starting…' : 'Start Live Tracking'}
        </button>
      </div>

      <Modal open={preview !== null} onClose={() => setPreview(null)} label="Document preview" className="max-w-[560px]">
        {preview ? (
          <div className="max-h-[94vh] overflow-y-auto">
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                <FileText size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{preview.name}</p>
                <p className="text-[0.76rem] text-ink-3">
                  {preview.file} • {preview.size}
                </p>
              </div>
              <button type="button" onClick={() => setPreview(null)} aria-label="Close" className="rounded-lg p-1 text-ink-2 hover:bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="bg-muted/50 p-5">
              <div className="rounded-xl border border-line bg-surface p-5 text-[0.8rem] shadow-card">
                <div className="flex items-start justify-between border-b border-line pb-3">
                  <div>
                    <p className="text-[1rem] font-bold uppercase">{preview.name}</p>
                    <p className="text-ink-3">{preview.file.replace(/\.pdf$/i, '')}</p>
                  </div>
                  <p className="text-right font-bold">
                    FarmX
                    <br />
                    <span className="text-[0.66rem] font-semibold text-ink-3">{pass.from}</span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 py-3">
                  <Row k="Gate Pass" v={pass.no} />
                  <Row k="Batch" v={pass.batch} />
                  <Row k="Vehicle" v={pass.vehicle.no} />
                  <Row k="Driver" v={pass.driver.name} />
                  <Row k="Date" v={pass.date} />
                  <Row k="Seal" v={data.seal} />
                </div>
                <table className="w-full border-t border-line text-left">
                  <tbody>
                    {items.map(i => (
                      <tr key={i.sku} className="border-b border-line">
                        <td className="py-2 font-semibold">{i.sku}</td>
                        <td className="py-2">{i.desc}</td>
                        <td className="py-2 text-right">{fmt(i.qty)} bags</td>
                        <td className="py-2 text-right">{i.weight.toFixed(2)} MT</td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td colSpan={2} className="py-2">
                        Total
                      </td>
                      <td className="py-2 text-right">{fmt(totalQty)} bags</td>
                      <td className="py-2 text-right">{totalWt.toFixed(2)} MT</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-5 py-4">
              <PTag tone="green" check className="mr-auto self-center">
                Validated
              </PTag>
              <button type="button" onClick={() => setPreview(null)} className={pbtn('white', 'h-10')}>
                Close
              </button>
              <button type="button" onClick={() => download(preview)} className={pbtn('orange', 'h-10')}>
                <Download size={15} /> Download
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

const Meta = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="min-w-0">
    <p className="text-[0.74rem] text-ink-2">{k}</p>
    <div className="mt-1.5 text-[1rem] font-bold">{v}</div>
  </div>
);

const Row = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="flex items-start justify-between gap-3 text-[0.8rem]">
    <span className="shrink-0 text-ink-2">{k}</span>
    <span className="text-right font-semibold">{v}</span>
  </div>
);

const InfoCard = ({icon, title, children}: {icon: ReactNode; title: string; children: ReactNode}) => (
  <div className="min-w-0 rounded-2xl border border-line p-4">
    <p className="flex items-center gap-2 text-[0.86rem] font-bold">
      <span className="text-brand">{icon}</span> {title}
    </p>
    <div className="mt-3 space-y-2">{children}</div>
  </div>
);

/** Deterministic QR-style matrix (finder patterns + hashed modules) drawn as SVG. */
function QrCode({seed, size = 108}: {seed: string; size?: number}) {
  const N = 21;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rnd = () => {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return (h >>> 0) / 4294967296;
    };
    const finder = (x: number, y: number) => [
      [0, 0],
      [N - 7, 0],
      [0, N - 7],
    ].some(([fx, fy]) => x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7);
    const out: [number, number][] = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!finder(x, y) && rnd() > 0.52) out.push([x, y]);
    return out;
  }, [seed]);
  const finder = (x: number, y: number) => (
    <g>
      <rect x={x} y={y} width={7} height={7} fill="currentColor" />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} fill="currentColor" />
    </g>
  );
  return (
    <svg width={size} height={size} viewBox={`-1 -1 ${N + 2} ${N + 2}`} className="text-[#111318]" role="img" aria-label="Gate pass QR code" shapeRendering="crispEdges">
      <rect x={-1} y={-1} width={N + 2} height={N + 2} fill="#fff" />
      {finder(0, 0)}
      {finder(N - 7, 0)}
      {finder(0, N - 7)}
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}
