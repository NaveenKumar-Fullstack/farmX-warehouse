'use client';
import {useRef, useState, type ChangeEvent} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowLeftRight, Box, Calendar, Check, ChevronRight, ClipboardCheck, Download, Expand, FileText, Layers, MapPin, MoreVertical, Package, Paperclip, Plus, SlidersHorizontal, Tag, Warehouse, X} from 'lucide-react';
import {FilterBox, InvCard, InvHeader, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {getVariance} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';

type Photo = {id: string; src: string; label: string; emoji?: string};
type Doc = {id: string; name: string; kind: string; meta: string};
type Dialog = null | 'recount' | 'issue' | 'evidence';

const kg = (n: number) => `${fmt(n)} Kg`;
const sKg = (n: number) => (n === 0 ? '0 Kg' : `${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} Kg`);
const sPct = (n: number) => (n === 0 ? '0.00%' : `${n > 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}%`);
const TL_ICON = {count: ClipboardCheck, transfer: ArrowLeftRight, grn: Package, adjust: SlidersHorizontal} as const;

function VarChip({n}: {n: number}) {
  return <span className={cn('inline-flex rounded-md px-2 py-0.5 text-[0.8rem] font-semibold', n < 0 ? 'bg-red-soft text-red' : n > 0 ? 'bg-green-soft text-green' : 'bg-grey-soft text-ink-2')}>{sKg(n)}</span>;
}

export default function VarianceInvestigation() {
  const router = useRouter();
  const res = useResource(getVariance);
  const d = res.data;
  const [f, setF] = useState<Record<string, string>>({warehouse: 'WH-A (Main)', zone: 'Z1', location: 'R1 › B04', reference: 'PC-25-0132', countedOn: '24 Jun 2025'});
  const [reason, setReason] = useState('Mis-pick');
  const [custom, setCustom] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [preview, setPreview] = useState<Photo | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState({who: 'Rahul S.', when: 'Today, 04:00 PM', severity: 'High', text: ''});
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const pics = photos ?? d.photos;
  const files = docs ?? d.documents;
  const diff = d.physical - d.system;
  const diffPct = (diff / d.system) * 100;
  const batchTotal = d.batches.reduce((s, b) => s + b.physical - b.system, 0);
  const locTotal = d.locations.reduce((s, b) => s + b.physical - b.system, 0);
  const reasons = [...d.reasons, ...custom];

  const addPhotos = (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...(e.target.files ?? [])];
    if (!list.length) return;
    setPhotos([...pics, ...list.map((file, i) => ({id: `u${Date.now()}${i}`, src: URL.createObjectURL(file), label: file.name}))]);
    toast.success('Photo evidence added', `${list.length} photo(s) attached.`);
    e.target.value = '';
  };
  const addDocs = (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...(e.target.files ?? [])];
    if (!list.length) return;
    setDocs([...files, ...list.map((file, i) => ({id: `ud${Date.now()}${i}`, name: file.name, kind: /\.xlsx?$|\.csv$/i.test(file.name) ? 'XLS' : 'PDF', meta: `Uploaded • ${Math.max(1, Math.round(file.size / 1024))} KB`}))]);
    toast.success('Document attached', list.map(x => x.name).join(', '));
    e.target.value = '';
  };
  const download = (doc: Doc) => {
    const url = URL.createObjectURL(new Blob([`${doc.name}\n${doc.meta}\nItem: ${d.item.name} (${d.item.sku})\nVariance: ${sKg(diff)}`], {type: 'text/plain'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.name.replace(/\.(pdf|xlsx)$/i, '.txt');
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.info('Downloading', doc.name);
  };
  const addReason = () => {
    const r = draft.trim();
    if (!r) return setAdding(false);
    if (!reasons.includes(r)) setCustom(c => [...c, r]);
    setReason(r);
    setDraft('');
    setAdding(false);
    toast.success('Reason selected', r);
  };
  const submitDialog = () => {
    if (dialog === 'recount') {
      toast.success('Recount scheduled', `${form.who} will recount ${d.item.name} at ${f.location} (${form.when}).`);
      setStatus('Recount Scheduled');
    } else if (dialog === 'issue') {
      if (form.text.trim().length < 5) return setErr('Describe the issue (at least 5 characters).');
      toast.success('Issue raised', `${form.severity} priority issue logged for ${d.item.sku}.`);
      setStatus('Issue Raised');
    }
    setErr('');
    setDialog(null);
  };

  const actions = [
    {label: 'Recount', icon: ClipboardCheck, on: () => setDialog('recount')},
    {label: 'Raise Issue', icon: AlertTriangle, on: () => setDialog('issue')},
    {label: 'Attach Evidence', icon: Paperclip, on: () => setDialog('evidence')},
  ];

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Variance Investigation', href: '/in-stock/reconciliation'}, {label: '03.13 Variance Investigation'}]}
        icon={<Layers size={22} />}
        title="03.13 Variance Investigation"
        subtitle="Investigate and resolve a stock mismatch for a specific item, batch and location."
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_316px]">
        <div className="min-w-0 space-y-5">
          <InvCard>
            <div className="grid gap-4 lg:grid-cols-[1fr_1.45fr]">
              <div className="flex gap-4 rounded-2xl border border-line p-3">
                <span className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-[linear-gradient(160deg,#fde6d6,#f7cdb4)] text-5xl dark:bg-none dark:bg-orange-soft">{d.item.emoji}</span>
                <div className="min-w-0 text-[0.84rem]">
                  <p className="text-[1.1rem] leading-tight font-bold">{d.item.name}</p>
                  <p className="text-ink-2">SKU: {d.item.sku}</p>
                  <p className="mt-2 flex items-center gap-1.5 text-ink-2"><Tag size={12} /> Category: <span className="text-ink">{d.item.category}</span></p>
                  <p className="flex items-center gap-1.5 text-ink-2"><Box size={12} /> UOM: <span className="text-ink">{d.item.uom}</span></p>
                  <p className="flex items-center gap-1.5 text-ink-2"><Calendar size={12} /> Type: <span className="text-ink">{d.item.type}</span></p>
                </div>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-2xl border border-[#f6e1c9] bg-[#fff8ef] p-3 dark:border-line dark:bg-orange-soft">
                    <span className="grid size-9 place-items-center rounded-lg bg-[#ffe9d2] text-brand dark:bg-surface"><Layers size={16} /></span>
                    <div>
                      <p className="text-[0.76rem] text-ink-2">Physical Quantity</p>
                      <p className="text-[1.35rem] leading-tight font-bold">{fmt(d.physical)}</p>
                      <p className="text-[0.84rem]">Kg</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-2xl border border-[#e4def8] bg-[#f8f6ff] p-3 dark:border-line dark:bg-purple-soft">
                    <span className="grid size-9 place-items-center rounded-lg bg-[#ece6ff] text-purple dark:bg-surface"><Layers size={16} /></span>
                    <div>
                      <p className="text-[0.76rem] text-ink-2">System Quantity</p>
                      <p className="text-[1.35rem] leading-tight font-bold">{fmt(d.system)}</p>
                      <p className="text-[0.84rem]">Kg</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-red/30 bg-red-soft/60 p-3">
                  <p className="flex flex-wrap items-center gap-2 text-[0.92rem] font-semibold">
                    <AlertTriangle size={15} className="text-red" /> Variance: <span className="text-red">{sKg(diff)} ({sPct(diffPct)})</span>
                  </p>
                  <Pill tone="amber" className="mt-2 border border-[#f6d59a]">Status: {status ?? d.status}</Pill>
                </div>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              <FilterBox className="min-w-0" label="Warehouse" value={f.warehouse} options={d.filters.warehouse} onChange={v => setF({...f, warehouse: v})} icon={<Warehouse size={15} />} />
              <FilterBox className="min-w-0" label="Zone" value={f.zone} options={d.filters.zone} onChange={v => setF({...f, zone: v})} icon={<Layers size={15} />} />
              <FilterBox className="min-w-0" label="Location" value={f.location} options={d.filters.location} onChange={v => setF({...f, location: v})} icon={<MapPin size={15} />} />
              <FilterBox className="min-w-0" label="Reference Count" value={f.reference} options={d.filters.reference} onChange={v => setF({...f, reference: v})} icon={<FileText size={15} />} />
              <FilterBox className="min-w-0" label="Counted On" value={f.countedOn} options={d.filters.countedOn} onChange={v => setF({...f, countedOn: v})} icon={<Calendar size={15} />} />
            </div>
          </InvCard>

          <InvCard title="Batch-level Breakdown" action={<span className="text-[0.84rem] text-ink-2">Total Variance: <b className="text-red">{sKg(batchTotal)}</b></span>}>
            <InvTable minW={640} head={['Batch No.', 'Expiry Date', 'Physical Qty', 'System Qty', <span key="v" className="block text-center">Variance</span>, <span key="p" className="block text-right">Variance %</span>]}>
              {d.batches.map(b => {
                const v = b.physical - b.system;
                return (
                  <tr key={b.batch}>
                    <Td className="font-medium">{b.batch}</Td>
                    <Td className="text-ink-2">{b.expiry}</Td>
                    <Td>{kg(b.physical)}</Td>
                    <Td>{kg(b.system)}</Td>
                    <Td className="text-center"><VarChip n={v} /></Td>
                    <Td className={cn('text-right font-semibold', v < 0 && 'text-red')}>{sPct((v / b.system) * 100)}</Td>
                  </tr>
                );
              })}
            </InvTable>
          </InvCard>

          <InvCard title="Location-level Breakdown" action={<span className="text-[0.84rem] text-ink-2">Total Variance: <b className="text-red">{sKg(locTotal)}</b></span>}>
            <InvTable minW={640} head={['Location', 'Zone', 'Physical Qty', 'System Qty', <span key="v" className="block text-center">Variance</span>, <span key="p" className="block text-right">Variance %</span>]}>
              {d.locations.map(l => {
                const v = l.physical - l.system;
                return (
                  <tr key={l.loc} className={cn(l.loc === f.location && 'bg-orange-soft/40')}>
                    <Td><button type="button" onClick={() => setF({...f, location: l.loc})} className="flex items-center gap-2 font-medium hover:text-brand"><MapPin size={13} className="text-brand" />{l.loc}</button></Td>
                    <Td className="text-ink-2">{l.zone}</Td>
                    <Td>{kg(l.physical)}</Td>
                    <Td>{kg(l.system)}</Td>
                    <Td className="text-center"><VarChip n={v} /></Td>
                    <Td className={cn('text-right font-semibold', v < 0 && 'text-red')}>{l.system ? sPct((v / l.system) * 100) : '0.00%'}</Td>
                  </tr>
                );
              })}
            </InvTable>
          </InvCard>

          <InvCard
            title="Movement Timeline"
            note="(Last 7 Days)"
            action={
              <Link href={`/in-stock/movements?sku=${d.item.sku}`} className="text-[0.84rem] font-semibold text-brand hover:underline">
                View Full Audit →
              </Link>
            }>
            <ol className="relative space-y-1">
              {d.timeline.map((t, i) => {
                const Icon = TL_ICON[t.icon as keyof typeof TL_ICON] ?? Package;
                return (
                  <li key={t.ref} className={cn('relative grid items-center gap-x-4 gap-y-1 rounded-xl py-2.5 pl-6 sm:grid-cols-[170px_200px_1fr_auto]', t.ref === f.reference && 'bg-orange-soft/40')}>
                    <span className="absolute top-1/2 left-0 size-2.5 -translate-y-1/2 rounded-full bg-brand" />
                    {i < d.timeline.length - 1 ? <span className="absolute top-1/2 left-[4px] h-full w-px bg-line" /> : null}
                    <span className="text-[0.84rem] text-ink-2">{t.at}</span>
                    <span className="flex items-center gap-2.5 font-semibold"><span className="grid size-7 place-items-center rounded-lg bg-orange-soft text-brand"><Icon size={14} /></span>{t.type}</span>
                    <span className="truncate text-[0.86rem]">{t.detail}</span>
                    <span className="justify-self-start rounded-lg bg-surface-2 px-2.5 py-1 text-[0.78rem] font-medium sm:justify-self-end">{t.ref}</span>
                  </li>
                );
              })}
            </ol>
          </InvCard>
        </div>

        <div className="space-y-5 xl:sticky xl:top-4">
          <InvCard title="Investigation Actions">
            <div className="space-y-2.5">
              <button type="button" onClick={() => router.push(`/in-stock/adjustment?sku=${d.item.sku}`)} className="flex w-full items-center gap-3 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-4 py-3 font-semibold text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105">
                <SlidersHorizontal size={16} /> <span className="flex-1 text-left">Adjust Stock</span> <ChevronRight size={16} />
              </button>
              {actions.map(a => (
                <button key={a.label} type="button" onClick={a.on} className="flex w-full items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.9rem] font-semibold hover:border-brand">
                  <a.icon size={16} className="text-brand" /> <span className="flex-1 text-left">{a.label}</span> <ChevronRight size={15} className="text-ink-3" />
                </button>
              ))}
            </div>
          </InvCard>

          <InvCard title="Possible Reason" note="(Select or Add)">
            <div className="flex flex-wrap gap-2">
              {reasons.map(r => (
                <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)} className={cn('inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.84rem] font-medium transition', reason === r ? 'border-brand bg-orange-soft text-brand' : 'border-line hover:border-brand/50')}>
                  {r}
                  {reason === r ? <span className="grid size-4 place-items-center rounded-full bg-brand text-white"><Check size={10} strokeWidth={3} /></span> : null}
                </button>
              ))}
            </div>
            {adding ? (
              <div className="mt-3 flex gap-2">
                <input autoFocus value={draft} onChange={e => setDraft(e.target.value.slice(0, 40))} onKeyDown={e => (e.key === 'Enter' ? addReason() : e.key === 'Escape' && setAdding(false))} placeholder="Type a reason…" className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand" />
                <button type="button" onClick={addReason} className="rounded-xl bg-brand px-3 text-[0.84rem] font-semibold text-white">Add</button>
              </div>
            ) : (
              <button type="button" onClick={() => setAdding(true)} className="mt-3 w-full rounded-xl border border-line px-3 py-2.5 text-left text-[0.86rem] text-ink-2 hover:border-brand">
                + Add Custom Reason
              </button>
            )}
          </InvCard>

          <InvCard
            title="Photo Evidence"
            note={`(${pics.length})`}
            action={
              <button type="button" onClick={() => photoInput.current?.click()} className="text-[0.84rem] font-semibold text-brand hover:underline">
                + Add Photo
              </button>
            }>
            <input ref={photoInput} type="file" accept="image/*" multiple hidden onChange={addPhotos} />
            <div className="grid grid-cols-2 gap-3">
              {pics.map(p => (
                <div key={p.id} className="relative h-28 overflow-hidden rounded-xl border border-line bg-[linear-gradient(160deg,#fde6d6,#f2c9ad)] dark:bg-none dark:bg-orange-soft">
                  {p.src ? <Image src={p.src} alt={p.label} fill unoptimized sizes="150px" className="object-cover" /> : <span className="grid h-full place-items-center text-5xl">{p.emoji}</span>}
                  <button type="button" aria-label="Expand photo" onClick={() => setPreview(p)} className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-md bg-white/90 text-ink shadow"><Expand size={12} /></button>
                  <button type="button" aria-label="Remove photo" onClick={() => setPhotos(pics.filter(x => x.id !== p.id))} className="absolute bottom-1.5 left-1/2 grid size-6 -translate-x-1/2 place-items-center rounded-full bg-white/90 text-ink shadow"><X size={12} strokeWidth={3} /></button>
                </div>
              ))}
              {!pics.length ? <p className="col-span-2 py-4 text-center text-[0.84rem] text-ink-3">No photos yet.</p> : null}
            </div>
          </InvCard>

          <InvCard
            title="Related Documents"
            note={`(${files.length})`}
            action={
              <button type="button" onClick={() => docInput.current?.click()} className="text-[0.84rem] font-semibold text-brand hover:underline">
                + Add Document
              </button>
            }>
            <input ref={docInput} type="file" multiple hidden onChange={addDocs} />
            <ul className="space-y-2.5">
              {files.map(doc => (
                <li key={doc.id} className="relative flex items-center gap-3 rounded-xl border border-line p-3">
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg text-[0.66rem] font-bold', doc.kind === 'XLS' ? 'bg-green-soft text-green' : 'bg-red-soft text-red')}>{doc.kind}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.84rem] font-semibold">{doc.name}</span>
                    <span className="block text-[0.72rem] text-ink-2">{doc.meta}</span>
                  </span>
                  <button type="button" aria-label={`Download ${doc.name}`} onClick={() => download(doc)} className="text-ink-3 hover:text-brand"><Download size={15} /></button>
                  <button type="button" aria-label="More" onClick={() => setMenu(menu === doc.id ? null : doc.id)} className="text-ink-3 hover:text-ink"><MoreVertical size={15} /></button>
                  {menu === doc.id ? (
                    <div className="absolute top-11 right-2 z-10 w-36 rounded-xl border border-line bg-surface p-1 text-[0.84rem] shadow-pop">
                      <button type="button" onClick={() => (download(doc), setMenu(null))} className="block w-full rounded-lg px-3 py-1.5 text-left hover:bg-muted">Download</button>
                      <button type="button" onClick={() => (setDocs(files.filter(x => x.id !== doc.id)), setMenu(null), toast.info('Document removed', doc.name))} className="block w-full rounded-lg px-3 py-1.5 text-left text-red hover:bg-red-soft">Remove</button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </InvCard>
        </div>
      </div>

      <FieldModal open={dialog === 'recount'} title="Schedule Recount" sub={`${d.item.name} · ${f.warehouse} › ${f.zone} › ${f.location}`} primary="Schedule Recount" onPrimary={submitDialog} onClose={() => setDialog(null)}>
        <FlowField label="Assign To" required>
          <select value={form.who} onChange={e => setForm({...form, who: e.target.value})} className={fieldCls}>
            {['Rahul S.', 'Neha P.', 'Sanjay K.', 'Priya M.'].map(x => <option key={x}>{x}</option>)}
          </select>
        </FlowField>
        <FlowField label="When" required>
          <select value={form.when} onChange={e => setForm({...form, when: e.target.value})} className={fieldCls}>
            {['Today, 04:00 PM', 'Tomorrow, 09:00 AM', 'Tomorrow, 02:00 PM'].map(x => <option key={x}>{x}</option>)}
          </select>
        </FlowField>
      </FieldModal>

      <FieldModal open={dialog === 'issue'} title="Raise Issue" sub={`Reason: ${reason} · Variance ${sKg(diff)}`} primary="Raise Issue" onPrimary={submitDialog} onClose={() => (setDialog(null), setErr(''))} error={err}>
        <FlowField label="Severity" required>
          <select value={form.severity} onChange={e => setForm({...form, severity: e.target.value})} className={fieldCls}>
            {['High', 'Medium', 'Low'].map(x => <option key={x}>{x}</option>)}
          </select>
        </FlowField>
        <FlowField label="Description" required>
          <textarea rows={3} value={form.text} onChange={e => setForm({...form, text: e.target.value})} placeholder="What went wrong?" className={cn(fieldCls, 'py-2')} />
        </FlowField>
      </FieldModal>

      <Modal open={dialog === 'evidence'} onClose={() => setDialog(null)} label="Attach evidence" className="max-w-[480px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <h2 className="flex-1 text-[1.2rem] font-semibold">Attach Evidence</h2>
            <ModalClose onClick={() => setDialog(null)} />
          </div>
          <p className="mt-1 text-[0.86rem] text-ink-2">Add photos of the bin / goods, or supporting documents (count sheets, reports).</p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => (setDialog(null), photoInput.current?.click())} className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-brand/60 p-5 font-semibold text-brand hover:bg-orange-soft">
              <Plus size={20} /> Photo
            </button>
            <button type="button" onClick={() => (setDialog(null), docInput.current?.click())} className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line p-5 font-semibold hover:border-brand">
              <FileText size={20} /> Document
            </button>
          </div>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} label="Photo preview" className="max-w-[640px]">
        {preview ? (
          <div className="p-4">
            <div className="flex items-center gap-3 pb-3">
              <p className="flex-1 font-semibold">{preview.label}</p>
              <ModalClose onClick={() => setPreview(null)} />
            </div>
            <div className="relative h-[360px] overflow-hidden rounded-xl bg-surface-2">
              {preview.src ? <Image src={preview.src} alt={preview.label} fill unoptimized sizes="640px" className="object-contain" /> : <span className="grid h-full place-items-center text-8xl">{preview.emoji}</span>}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
