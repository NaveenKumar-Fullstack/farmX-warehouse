'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useRef, useState, type ReactNode} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Ellipsis,
  ExternalLink,
  Eye,
  FileText,
  Hand,
  Info,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Truck,
  Upload,
  Zap,
} from 'lucide-react';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {PCard, PCheck, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn, fmt, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchDocsRepository as repo, type DocsDashboard} from '@/repositories/dispatch-docs.repository';
import type {AuditEvent, DocKind} from '@/mocks/dispatch-docs.mock';
import type {StatusTone} from '@/types';

export default function DocumentsCompliancePage() {
  const {status, data, error, retry} = useResource(repo.dashboard);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Docs data={data} />;
}

const TYPE_TONE: Record<DocKind, StatusTone> = {Invoice: 'amber', Challan: 'blue', 'E-way Bill': 'purple', LR: 'grey', POD: 'orange'};
const KPI_ICON: Record<string, ReactNode> = {
  ready: <Layers size={20} />,
  missing: <TriangleAlert size={20} />,
  eway: <FileText size={20} />,
  vehicle: <ShieldCheck size={20} />,
  holds: <Hand size={20} />,
};
const KPI_BOX: Record<string, string> = {
  orange: 'bg-orange-soft text-brand',
  green: 'bg-green-soft text-[#128a5c]',
  red: 'bg-red-soft text-red',
};
const AUDIT_ICON: Record<AuditEvent['icon'], ReactNode> = {doc: <FileText size={15} />, shield: <ShieldCheck size={15} />, upload: <Upload size={15} />, truck: <Truck size={15} />};
const AVATAR: Record<string, string> = {R: 'bg-muted text-ink-2', S: 'bg-[#fff6d6] text-[#b4870d]', K: 'bg-green-soft text-[#128a5c]', A: 'bg-purple-soft text-purple'};
const DATES = ['Today, 15 Jan 2025', 'Yesterday, 14 Jan 2025', 'Last 7 days', 'This month'];

function Docs({data}: {data: DocsDashboard}) {
  const router = useRouter();
  const [date, setDate] = useState(DATES[0]);
  const [checklist, setChecklist] = useState(data.checklist);
  const [templates, setTemplates] = useState(data.templates);
  const [recent, setRecent] = useState(data.recent);
  const [audit, setAudit] = useState(data.audit);
  const [allDocs, setAllDocs] = useState(false);
  const [fullTrail, setFullTrail] = useState(false);
  const [manage, setManage] = useState<null | 'list' | 'add'>(null);
  const [sel, setSel] = useState(0);
  const [preview, setPreview] = useState<{type: DocKind; no: string} | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const lrRef = useRef<HTMLInputElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);

  const pending = checklist.filter(c => !c.verified);
  const docs = data.preview.docs;
  const current = docs[sel];

  const verify = async () => {
    if (!pending.length) return toast.info('Checklist already verified', 'All compliance checks are complete.');
    setBusy('verify');
    try {
      setChecklist(await repo.verifyChecklist());
      setAudit((await repo.dashboard()).audit);
      toast.success('Checklist verified', `${pending.length} pending check${pending.length > 1 ? 's' : ''} marked verified.`);
    } catch (e) {
      toast.error('Could not verify', (e as Error).message);
    }
    setBusy(null);
  };
  const tick = (id: string, v: boolean) => setChecklist(cs => cs.map(c => (c.id === id ? {...c, verified: v} : c)));

  const move = (d: number) => {
    const n = (sel + d + docs.length) % docs.length;
    setSel(n);
    stripRef.current?.children[n]?.scrollIntoView({behavior: 'smooth', inline: 'nearest', block: 'nearest'});
  };

  const onLr = async (f?: File) => {
    if (!f) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return toast.error('Unsupported file', 'Upload the LR as PDF, JPG or PNG.');
    if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'LR file must be 10 MB or smaller.');
    setBusy('lr');
    try {
      const r = await repo.uploadLr({name: f.name, size: f.size});
      setRecent(r.recent);
      setAudit(r.audit);
      toast.success('LR uploaded', `${f.name} attached to ${data.preview.dispatch}.`);
    } catch (e) {
      toast.error('Upload failed', (e as Error).message);
    }
    setBusy(null);
  };

  const trail = fullTrail ? audit : audit.slice(0, 4);
  const rows = allDocs ? recent : recent.slice(0, 5);

  return (
    <div className="space-y-5">
      <DHeader
        home={false}
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Documents & Compliance'}]}
        title="Documents & Compliance Dashboard"
        subtitle="Generate, track and ensure dispatch documents & statutory compliance for every shipment."
        right={
          <div className="flex flex-wrap items-center gap-3">
            <span className="relative inline-flex">
              <Calendar size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
              <select aria-label="Date range" value={date} onChange={e => setDate(e.target.value)} className="h-11 appearance-none rounded-xl border border-line bg-surface pr-9 pl-10 text-[0.88rem] shadow-card outline-none focus:border-brand">
                {DATES.map(d => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
            </span>
            <Link href={DR.invoice} className={pbtn('orange')}>
              <Plus size={17} /> Generate Documents
            </Link>
          </div>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {data.kpis.map(k => (
          <div key={k.key} className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', KPI_BOX[k.tone])}>{KPI_ICON[k.key]}</span>
            <div className="min-w-0">
              <p className="text-[0.8rem] leading-snug text-ink-2">{k.label}</p>
              <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-[1.35rem] font-bold">{fmt(k.value)}</span>
                <span className={cn('inline-flex items-center text-[0.74rem] font-semibold', k.up ? 'text-[#128a5c]' : 'text-red')}>
                  {k.up ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                  {k.delta}
                </span>
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Score / generation / readiness */}
      <div className="grid gap-5 lg:grid-cols-3">
        <PCard
          title={
            <span className="flex items-center gap-2">
              <Layers size={17} /> Compliance Score <Info size={14} className="text-ink-3" />
            </span>
          }>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <div className="flex flex-col items-center">
              <Gauge value={data.compliance.score} />
              <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-green-soft px-2.5 py-1 text-[0.72rem] font-semibold text-[#128a5c]">
                <ArrowUp size={12} /> {data.compliance.delta}
              </span>
            </div>
            <ul className="space-y-1 rounded-xl bg-muted/60 p-2.5">
              {data.compliance.parts.map(p => (
                <li key={p.label} className="flex items-center justify-between gap-2 py-1 text-[0.76rem]">
                  <span className="max-w-[76px] leading-snug text-ink-2">{p.label}</span>
                  <span className="font-bold">{p.value}%</span>
                </li>
              ))}
            </ul>
          </div>
        </PCard>

        <PCard
          title={
            <span className="flex items-center gap-2">
              <ChartColumn size={17} /> Document Generation Status
            </span>
          }>
          <ul className="space-y-3.5">
            {data.generation.map(g => {
              const pct = Math.round((g.done / g.total) * 100);
              const tone = pct >= 95 ? 'bg-green-soft text-[#128a5c]' : pct >= 75 ? 'bg-[#fff6e0] text-[#b4570d]' : 'bg-red-soft text-red';
              return (
                <li key={g.label} className="grid grid-cols-[minmax(0,1fr)_96px_auto] items-center gap-3 text-[0.84rem]">
                  <span className="flex min-w-0 items-center gap-2">
                    <FileText size={15} className="shrink-0 text-ink-3" />
                    <span className="truncate">{g.label}</span>
                  </span>
                  <span>
                    <span className="block text-right text-[0.74rem]">
                      {fmt(g.done)} / {fmt(g.total)}
                    </span>
                    <span className="mt-1 block h-1.5 rounded-full bg-track">
                      <span className="block h-full rounded-full bg-brand" style={{width: `${pct}%`}} />
                    </span>
                  </span>
                  <span className={cn('rounded-md px-1.5 py-0.5 text-[0.72rem] font-semibold', tone)}>{pct}%</span>
                </li>
              );
            })}
          </ul>
        </PCard>

        <PCard
          title={
            <span className="flex items-center gap-2">
              <Truck size={17} /> Dispatch Documentation Readiness
            </span>
          }>
          <ol className="flex items-start justify-between">
            {data.readiness.steps.map((s, i) => (
              <li key={s.label} className="relative flex flex-1 flex-col items-center text-center">
                {i ? <span className={cn('absolute top-3.5 right-1/2 h-0.5 w-full', 'bg-green')} /> : null}
                <span className={cn('relative grid size-7 place-items-center rounded-full', s.done ? 'bg-green text-white' : 'border-2 border-brand bg-surface')}>
                  {s.done ? <Check size={14} strokeWidth={3} /> : <span className="size-2.5 rounded-full bg-brand" />}
                </span>
                <span className="mt-2 text-[0.8rem] font-semibold">{s.label}</span>
                <span className="text-[0.7rem] text-ink-3">{s.sub}</span>
                <span className="text-[0.76rem]">{s.value}</span>
              </li>
            ))}
          </ol>
          <Link href={DR.ready} className="mt-4 flex items-center gap-3 rounded-xl border border-brand/30 bg-orange-soft p-3 text-[0.8rem] hover:border-brand">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand">
              <Layers size={15} />
            </span>
            <span className="min-w-0 flex-1">{data.readiness.pending} dispatches are pending documentation or compliance verification.</span>
            <ChevronRight size={16} className="text-brand" />
          </Link>
        </PCard>
      </div>

      {/* Templates / checklist / recent */}
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
        <PCard
          title={
            <span className="flex items-center gap-2">
              <Layers size={15} /> Document Templates
            </span>
          }
          action={
            <button type="button" onClick={() => setManage('list')} className="rounded-lg border border-line px-3 py-1.5 text-[0.78rem] font-medium hover:border-brand">
              Manage
            </button>
          }>
          <div className="grid grid-cols-3 gap-2.5">
            {templates
              .filter(t => t.active)
              .map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreview({type: (['Invoice', 'Challan', 'E-way Bill', 'LR', 'POD'].includes(t.kind) ? t.kind : 'Invoice') as DocKind, no: `${t.name} Template`})}
                  className="flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-xl border border-line bg-muted/40 px-1 py-2 text-center hover:border-brand">
                  <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand">
                    <FileText size={15} />
                  </span>
                  <span className="text-[0.76rem] leading-tight font-semibold">{t.name}</span>
                  <span className="text-[0.66rem] text-ink-3">Template</span>
                </button>
              ))}
            <button type="button" onClick={() => setManage('add')} className="flex min-h-[104px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong text-[0.76rem] text-ink-2 hover:border-brand hover:text-brand">
              <Plus size={18} /> Add Template
            </button>
          </div>
        </PCard>

        <PCard
          title={
            <span className="flex items-center gap-2">
              <ClipboardCheck size={15} /> Pending Compliance Checklist
            </span>
          }
          action={
            <button type="button" onClick={verify} disabled={busy === 'verify'} className={pbtn('orange', 'h-auto px-4 py-2 text-[0.8rem] leading-tight')}>
              {busy === 'verify' ? 'Verifying…' : 'Verify Checklist'}
            </button>
          }>
          <ul className="space-y-3.5">
            {checklist.map(c => (
              <li key={c.id} className="flex items-start gap-2">
                <PCheck checked={c.verified} onChange={v => tick(c.id, v)} className="min-w-0 flex-1 text-[0.8rem]">
                  {c.label}
                </PCheck>
                {c.verified ? (
                  <PTag tone="green" check>
                    Verified
                  </PTag>
                ) : (
                  <PTag tone="red">{c.pending} Pending</PTag>
                )}
              </li>
            ))}
          </ul>
        </PCard>

        <PCard
          title={
            <span className="flex items-center gap-2">
              <FileText size={15} /> Recent Generated Documents
            </span>
          }
          action={
            <button type="button" onClick={() => setAllDocs(v => !v)} className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-[#128a5c] hover:underline">
              {allDocs ? 'Show Less' : 'View All'} <ArrowRight size={14} />
            </button>
          }>
          <div className="overflow-x-auto">
            <table className="w-full text-[0.78rem]">
              <thead>
                <tr className="border-b border-line text-left text-[0.64rem] font-semibold tracking-wide text-ink-3 uppercase">
                  <th className="py-2 pr-2">Doc No.</th>
                  <th className="py-2 pr-2">Type</th>
                  <th className="py-2 pr-2">Dispatch / Order</th>
                  <th className="py-2 pr-2">Generated</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.no} className="border-b border-line last:border-0">
                    <td className="py-3 pr-2 font-semibold break-all">{r.no}</td>
                    <td className="py-3 pr-2">
                      <PTag tone={TYPE_TONE[r.type]} className="px-2 text-[0.68rem]">
                        {r.type}
                      </PTag>
                    </td>
                    <td className="py-3 pr-2">{r.order}</td>
                    <td className="py-3 pr-2 text-ink-2">{r.generated}</td>
                    <td className="py-3">
                      <PTag tone="green" className="px-2 text-[0.68rem]">
                        <span className="size-1.5 rounded-full bg-current" /> {r.status}
                      </PTag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </PCard>
      </div>

      {/* Preview / audit */}
      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <PCard
          title={
            <span className="flex items-center gap-2">
              <FileText size={16} /> Document Preview
            </span>
          }
          action={
            <span className="text-[0.8rem] text-ink-2">
              {data.preview.dispatch} • {docs.length} Documents
            </span>
          }>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous document" onClick={() => move(-1)} className="grid size-8 shrink-0 place-items-center rounded-full border border-line hover:border-brand">
              <ChevronLeft size={16} />
            </button>
            <div ref={stripRef} className="no-scrollbar flex min-w-0 flex-1 gap-3 overflow-x-auto px-1 py-1">
              {docs.map((d, i) => (
                <button key={d.no} type="button" onClick={() => setSel(i)} onDoubleClick={() => setPreview(d)} className="flex w-[84px] shrink-0 flex-col items-center text-center">
                  <span className={cn('relative block h-[104px] w-full rounded-xl border-2 bg-surface p-2 text-left', i === sel ? 'border-brand' : 'border-line')}>
                    <span className={cn('text-[0.5rem] font-bold', i === sel ? 'text-brand' : 'text-ink-3')}>FarmX</span>
                    {i === sel ? (
                      <span className="absolute top-1.5 right-1.5 grid size-4 place-items-center rounded-full bg-brand text-white">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : null}
                    <span className="mt-1.5 block h-1 w-3/4 rounded bg-line" />
                    <span className="mt-2 block h-7 rounded border border-line bg-muted/50" />
                    <span className="mt-2 block h-1 w-1/2 rounded bg-line" />
                    {d.type === 'E-way Bill' ? <span className="absolute right-2 bottom-2 size-3.5 bg-ink-2" /> : null}
                  </span>
                  <span className="mt-1.5 text-[0.78rem] font-semibold">{d.type}</span>
                  <span className="text-[0.68rem] text-ink-3">{d.no}</span>
                </button>
              ))}
            </div>
            <button type="button" aria-label="Next document" onClick={() => move(1)} className="grid size-8 shrink-0 place-items-center rounded-full border border-line hover:border-brand">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setPreview(current)} className={pbtn('white', 'h-10 flex-1 bg-muted px-4 text-[0.84rem]')}>
              <Eye size={16} /> Preview PDF
            </button>
            <button type="button" onClick={() => setPreview(docs.find(d => d.type === 'E-way Bill') ?? current)} className={pbtn('white', 'h-10 flex-1 px-4 text-[0.84rem]')}>
              <ExternalLink size={15} /> Open E-way Bill
            </button>
            <button type="button" onClick={() => lrRef.current?.click()} disabled={busy === 'lr'} className={pbtn('white', 'h-10 flex-1 px-4 text-[0.84rem]')}>
              <Upload size={15} /> {busy === 'lr' ? 'Uploading…' : 'Upload LR'}
            </button>
            <input
              ref={lrRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="hidden"
              onChange={e => {
                void onLr(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <span className="relative">
              <button type="button" aria-label="More actions" aria-expanded={more} onClick={() => setMore(v => !v)} className={pbtn('white', 'h-10 px-3')}>
                <Ellipsis size={18} />
              </button>
              {more ? (
                <span className="absolute right-0 bottom-12 z-10 w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                  {[
                    ['Download all (ZIP)', () => toast.success('Download started', `${docs.length} documents for ${data.preview.dispatch}.`)],
                    ['Print selected', () => toast.info('Sent to printer', `${current.type} ${current.no}`)],
                    ['Regenerate documents', () => router.push(DR.invoice)],
                  ].map(([label, fn]) => (
                    <button
                      key={label as string}
                      type="button"
                      onClick={() => {
                        setMore(false);
                        (fn as () => void)();
                      }}
                      className="block w-full px-3.5 py-2 text-left hover:bg-muted">
                      {label as string}
                    </button>
                  ))}
                </span>
              ) : null}
            </span>
          </div>
        </PCard>

        <PCard
          title={
            <span className="flex items-center gap-2">
              <Zap size={16} /> Dispatch Audit Trail
            </span>
          }
          action={
            <button type="button" onClick={() => setFullTrail(v => !v)} className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-[#128a5c] hover:underline">
              {fullTrail ? 'Show Less' : 'View Full Trail'} <ArrowRight size={14} />
            </button>
          }>
          <ol className="relative space-y-4">
            <span className="absolute top-3 bottom-3 left-[7px] w-0.5 bg-brand/60" aria-hidden />
            {trail.map((a, i) => (
              <li key={`${a.title}-${a.at}-${i}`} className="relative flex items-center gap-3">
                <span className="relative size-4 shrink-0 rounded-full border-2 border-brand bg-surface" />
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{AUDIT_ICON[a.icon]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.84rem] font-semibold">{a.title}</span>
                  <span className="block truncate text-[0.74rem] text-ink-2" title={a.detail}>
                    {a.detail}
                  </span>
                </span>
                <span className="shrink-0 text-[0.72rem] text-ink-2">{a.at}</span>
                <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.66rem] font-bold', AVATAR[a.by] ?? AVATAR.R)}>{a.by}</span>
              </li>
            ))}
          </ol>
        </PCard>
      </div>

      <TemplatesModal
        mode={manage}
        onClose={() => setManage(null)}
        templates={templates}
        onChange={setTemplates}
        setMode={setManage}
      />
      <PreviewModal doc={preview} onClose={() => setPreview(null)} dispatch={data.preview.dispatch} />
    </div>
  );
}

/** Segmented semicircle gauge (Figma "93% Compliance"). */
function Gauge({value}: {value: number}) {
  const n = 22;
  const lit = Math.round((value / 100) * n);
  const cx = 80;
  const cy = 80;
  return (
    <div className="relative w-[160px]">
      <svg viewBox="0 0 160 92" className="w-full" aria-hidden>
        {Array.from({length: n}, (_, i) => {
          const a = Math.PI + (i / (n - 1)) * Math.PI;
          const r1 = 58;
          const r2 = 74;
          return (
            <line
              key={i}
              x1={cx + r1 * Math.cos(a)}
              y1={cy + r1 * Math.sin(a)}
              x2={cx + r2 * Math.cos(a)}
              y2={cy + r2 * Math.sin(a)}
              strokeWidth={7}
              strokeLinecap="round"
              className={i < lit ? 'stroke-brand' : 'stroke-track'}
            />
          );
        })}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <p className="text-[1.6rem] leading-none font-bold">{value}%</p>
        <p className="mt-1 text-[0.72rem] text-ink-2">Compliance</p>
      </div>
    </div>
  );
}

const KINDS = ['Invoice', 'Challan', 'E-way Bill', 'LR', 'POD', 'Other'];
function TemplatesModal({mode, onClose, templates, onChange, setMode}: {mode: null | 'list' | 'add'; onClose: () => void; templates: DocsDashboard['templates']; onChange: (t: DocsDashboard['templates']) => void; setMode: (m: 'list' | 'add') => void}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async () => {
    setBusy(true);
    setErr('');
    try {
      onChange(await repo.addTemplate(name, kind));
      toast.success('Template added', `${name.trim()} template is now available.`);
      setName('');
      setMode('list');
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Modal open={!!mode} onClose={onClose} label="Manage document templates" className="max-w-lg">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <h2 className="flex-1 text-[1.05rem] font-bold">{mode === 'add' ? 'Add Template' : 'Manage Templates'}</h2>
        <ModalClose onClick={onClose} />
      </div>
      <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
        {mode === 'list' ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {templates.map(t => (
              <li key={t.id} className="flex items-center gap-3 px-3.5 py-3">
                <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand">
                  <FileText size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.88rem] font-semibold">{t.name} Template</span>
                  <span className="block text-[0.74rem] text-ink-3">
                    {t.kind} · Updated {t.updated}
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={t.active}
                  aria-label={`${t.name} active`}
                  onClick={async () => onChange(await repo.toggleTemplate(t.id))}
                  className={cn('relative h-6 w-10 rounded-full transition', t.active ? 'bg-brand' : 'bg-line-strong')}>
                  <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', t.active ? 'left-[18px]' : 'left-0.5')} />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${t.name}`}
                  onClick={async () => {
                    onChange(await repo.removeTemplate(t.id));
                    toast.info('Template removed', `${t.name} template deleted.`);
                  }}
                  className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-3">
            <label className="block text-[0.82rem] font-medium">
              Template name
              <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Credit Note" className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3.5 text-[0.88rem] outline-none focus:border-brand" />
            </label>
            <label className="block text-[0.82rem] font-medium">
              Document type
              <select value={kind} onChange={e => setKind(e.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand">
                {KINDS.map(k => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {err ? <p className="text-[0.8rem] text-red">{err}</p> : null}
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2.5 border-t border-line px-5 py-4">
        {mode === 'list' ? (
          <>
            <button type="button" onClick={onClose} className={pbtn('white', 'h-10')}>
              Close
            </button>
            <button type="button" onClick={() => setMode('add')} className={pbtn('orange', 'h-10')}>
              <Plus size={16} /> Add Template
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setMode('list')} className={pbtn('white', 'h-10')}>
              Back
            </button>
            <button type="button" onClick={add} disabled={busy} className={pbtn('orange', 'h-10')}>
              {busy ? 'Saving…' : 'Save Template'}
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

function PreviewModal({doc, onClose, dispatch}: {doc: {type: DocKind; no: string} | null; onClose: () => void; dispatch: string}) {
  return (
    <Modal open={!!doc} onClose={onClose} label="Document preview" className="max-w-2xl">
      {doc ? (
        <>
          <div className="flex items-center gap-3 border-b border-line px-5 py-4">
            <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
              <FileText size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.02rem] font-bold">
                {doc.type} · {doc.no}
              </h2>
              <p className="text-[0.78rem] text-ink-2">{dispatch} · PDF preview</p>
            </div>
            <ModalClose onClick={onClose} />
          </div>
          <div className="max-h-[68vh] overflow-y-auto bg-muted/50 p-5">
            <div className="mx-auto max-w-xl rounded-xl border border-line bg-surface p-6 text-[0.78rem] shadow-card">
              <div className="flex items-start justify-between">
                <span className="text-[1.15rem] font-extrabold text-brand italic">FarmX</span>
                <span className="text-right">
                  <span className="block text-[0.95rem] font-bold">{doc.type === 'Invoice' ? 'Tax Invoice' : doc.type === 'LR' ? 'Lorry Receipt' : doc.type === 'POD' ? 'Proof of Delivery' : doc.type}</span>
                  <span className="text-ink-2">No. {doc.no}</span>
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 border-y border-line py-3 text-ink-2">
                <p>
                  <b className="text-ink">From</b>
                  <br />
                  FarmX Warehouses Pvt. Ltd.
                  <br />
                  Mother WH – Eluru, AP – 521102
                </p>
                <p>
                  <b className="text-ink">To</b>
                  <br />
                  GreenField Poultry Pvt. Ltd.
                  <br />
                  Gannavaram, Krishna, AP – 521101
                </p>
              </div>
              <table className="mt-3 w-full">
                <thead className="text-left text-ink-3">
                  <tr>
                    <th className="py-1.5">Item</th>
                    <th className="py-1.5 text-right">Qty</th>
                    <th className="py-1.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-line">
                    <td className="py-1.5">Layer Feed 50kg</td>
                    <td className="py-1.5 text-right">100 Bags</td>
                    <td className="py-1.5 text-right">1,85,000.00</td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="py-1.5">Broiler Mineral Premix</td>
                    <td className="py-1.5 text-right">25 Drums</td>
                    <td className="py-1.5 text-right">1,05,000.00</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 flex justify-between rounded-lg bg-orange-soft px-3 py-2 font-bold">
                <span className="text-brand">Total (₹)</span> 3,18,150.00
              </p>
              {doc.type === 'E-way Bill' ? <p className="mt-3 text-ink-2">Vehicle AP 39 UB 4402 · Valid till 16 Jan 2025, 11:59 PM · Distance 42 km</p> : null}
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-line px-5 py-4">
            <button type="button" onClick={onClose} className={pbtn('white', 'h-10')}>
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                toast.success('Download started', `${doc.no}.pdf`);
                onClose();
              }}
              className={pbtn('orange', 'h-10')}>
              Download PDF
            </button>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
