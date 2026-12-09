'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {AlarmClock, ArrowLeft, ArrowRight, BadgeCheck, CircleCheck, Copy, Eye, FileText, Filter, Package, Plus, PlusCircle, Search, Truck} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {EntryStatusCard, GateEmpty, GateKpiCard, RecentActivityCard} from '@/components/gate/GateParts';
import {BoxPages, FormModal} from '@/components/inbound/GateKit';
import {Modal} from '@/components/ui/Modal';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {GateVehicleRow, MOCK_GQ_MODAL, QueueTab} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast, useScope} from '@/store';

const PER_PAGE = 5;
const BAG_KG = 50;

/** Figma "Gate & weighbridge" with the Gate Queue and the document-check dialogs. */
export default function GatePage() {
  const router = useRouter();
  const {warehouse: scope, setWarehouse} = useScope();
  const res = useResource(() => warehouseRepository.gate.dashboard(scope), [scope]);
  const queue = useResource(gateflowRepository.queue);
  const [tab, setTab] = useState<QueueTab>('expected');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [modal, setModal] = useState<{step: 'info' | 'docs'; row: GateVehicleRow} | null>(null);
  const [ask, setAsk] = useState(false);
  const d = res.data;
  const g = queue.data;

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/\s+/g, '');
    return (g?.rows ?? []).filter(r => r.tabs.includes(tab) && (status === 'all' || r.status === status) && (!needle || `${r.vehicle}${r.vendor}${r.asn}`.toLowerCase().replace(/\s+/g, '').includes(needle)));
  }, [g, tab, q, status]);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const p = Math.min(page, pages);
  const shown = rows.slice((p - 1) * PER_PAGE, p * PER_PAGE);
  const allOn = shown.length > 0 && shown.every(r => sel.includes(r.vehicle));

  const act = (r: GateVehicleRow) => (r.href ? router.push(r.href) : setModal({step: 'info', row: r}));

  return (
    <div className="space-y-5">
      <div>
        <Link href="/inbound/dashboard" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          <ArrowLeft size={13} /> Back to dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.05rem)] font-semibold tracking-tight">Gate &amp; weighbridge</h1>
            <p className="mt-1 text-[0.86rem] text-ink-3">Every vehicle is identified, checked and timestamped before it enters.</p>
          </div>
          <Link href="/gate/asn" className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-[0.88rem] font-medium shadow-[0_6px_20px_-8px_rgba(16,24,40,.25)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Review ASN
          </Link>
          <Link href="/gate/entry" className="brand-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.88rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)] transition hover:-translate-y-0.5">
            Gate Entry
          </Link>
        </div>
      </div>

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : !d.shipments.length ? (
        <GateEmpty kpis={d.emptyKpis} onNew={() => router.push('/gate/entry')} onSchedule={() => (setWarehouse('mother'), toast.info('Showing Mother WH - Eluru', '3 vehicles are scheduled there today.'))} />
      ) : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {d.kpis.map(k => (
              <GateKpiCard key={k.id} k={k} />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <EntryStatusCard slices={d.entry} />
            <RecentActivityCard rows={d.activity} />
          </div>
        </div>
      )}

      {queue.status === 'error' ? (
        <ErrorState error={queue.error} onRetry={queue.retry} />
      ) : !g ? null : (
        <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-[1.5rem] font-semibold tracking-tight">Gate Queue</h2>
            <label className="flex h-10 w-full items-center gap-2 rounded-md border border-line px-3 text-ink-3 focus-within:border-brand sm:w-[255px]">
              <Search size={14} />
              <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search by Vehicle No., ASN, Vendor.." aria-label="Search gate queue" className="min-w-0 flex-1 bg-transparent text-[0.84rem] text-ink outline-none placeholder:text-ink-3" />
            </label>
            <Dropdown
              value={status}
              onChange={v => (setStatus(v), setPage(1))}
              align="right"
              ariaLabel="Filter by status"
              className="rounded-md"
              label={<Filter size={15} className={cn(status !== 'all' && 'text-brand')} />}
              options={[{id: 'all', label: 'All statuses'}, ...[...new Set(g.rows.map(r => r.status))].map(s => ({id: s, label: s}))]}
            />
          </div>
          <div role="tablist" aria-label="Queue" className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
            {g.tabs.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => (setTab(t.id), setPage(1), setSel([]))} className={cn('h-9 min-w-max rounded-lg border px-3.5 text-[0.84rem] font-semibold transition', tab === t.id ? 'border-brand bg-brand text-white' : 'border-line text-ink-2 hover:text-ink')}>
                {t.label} ({t.count})
              </button>
            ))}
          </div>
          <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className="bg-surface-2 text-[0.82rem] font-semibold text-ink-2">
                  <th className="w-12 px-3 py-3.5">
                    <input type="checkbox" aria-label="Select all vehicles" checked={allOn} onChange={() => setSel(allOn ? [] : shown.map(r => r.vehicle))} className="size-4 accent-brand" />
                  </th>
                  {['Vehicle No.', 'Vendor', 'ASN No.', 'Arrival Time', 'Status', 'Dock', 'Actions'].map(h => (
                    <th key={h} className="px-3 py-3.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={r.vehicle} className={cn('border-t border-line text-[0.88rem]', i === 0 && tab === 'expected' && 'bg-orange-soft/40')}>
                    <td className="px-3 py-3">
                      <input type="checkbox" aria-label={`Select ${r.vehicle}`} checked={sel.includes(r.vehicle)} onChange={() => setSel(s => (s.includes(r.vehicle) ? s.filter(x => x !== r.vehicle) : [...s, r.vehicle]))} className="size-4 accent-brand" />
                    </td>
                    <td className="px-3 py-3 font-bold whitespace-nowrap">{r.vehicle}</td>
                    <td className="px-3 py-3">{r.vendor}</td>
                    <td className="px-3 py-3 text-ink-2">{r.asn}</td>
                    <td className="px-3 py-3 whitespace-nowrap">{r.arrival}</td>
                    <td className="px-3 py-3">
                      <Chip tone={r.tone} className="!rounded-full !text-[0.76rem] tracking-wide">
                        {r.status}
                      </Chip>
                    </td>
                    <td className="px-3 py-3 font-semibold">{r.dock}</td>
                    <td className="px-3 py-3">
                      <button onClick={() => act(r)} className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-[0.82rem] font-semibold whitespace-nowrap text-[#a6300c] hover:border-brand dark:text-orange">
                        {r.action} →
                      </button>
                    </td>
                  </tr>
                ))}
                {shown.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-ink-2">
                      No vehicles match.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <BoxPages page={p} pages={pages} onPage={setPage} total={`Showing ${rows.length ? (p - 1) * PER_PAGE + 1 : 0}–${(p - 1) * PER_PAGE + shown.length} of ${rows.length} vehicles`} />
        </section>
      )}

      {g ? (
        <DocsDialog
          m={g.modal}
          state={modal}
          onClose={() => setModal(null)}
          onStep={step => setModal(s => (s ? {...s, step} : s))}
          onArrive={() => {
            setModal(null);
            toast.success('Vehicle at gate', `${modal?.row.vehicle ?? ''} · capture arrival details`);
            router.push('/gate/entry');
          }}
          onReview={() => (setModal(null), router.push('/gate/documents'))}
          onRequest={() => setAsk(true)}
        />
      ) : null}
      <FormModal
        open={ask}
        onClose={() => setAsk(false)}
        title="Request missing documents"
        desc="Select missing mandatory documents and notify the vendor."
        fields={[
          {label: 'Shipment', value: g?.modal.shipment ?? ''},
          {label: 'Vendor', value: modal?.row.vendor ?? 'ABC Pharma'},
          {label: 'Missing document', value: '3PL logistics receipt (LR copy)', required: true, edit: (g?.modal.compliance ?? []).map(c => c.name)},
          {label: 'Vendor message', value: `Upload the missing document against ${g?.modal.po ?? ''} before gate entry.`, edit: true},
        ]}
        primary="Send request"
        onPrimary={v => (setAsk(false), toast.success('Request sent to vendor', `${v[2]} (prototype)`))}
      />
    </div>
  );
}

type ModalData = typeof MOCK_GQ_MODAL;
function DocsDialog({m, state, onClose, onStep, onArrive, onReview, onRequest}: {m: ModalData; state: {step: 'info' | 'docs'; row: GateVehicleRow} | null; onClose: () => void; onStep: (s: 'info' | 'docs') => void; onArrive: () => void; onReview: () => void; onRequest: () => void}) {
  const [lines, setLines] = useState(m.lines.map(l => ({...l})));
  const [checked, setChecked] = useState<string[]>([]);
  const total = lines.reduce((s, l) => s + (Number(l.qty) || 0), 0);
  const ready = checked.length;

  const manifest = (
    <section className="rounded-2xl border border-line p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
          <Package size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.15rem] font-semibold">Products Manifest</h3>
          <p className="text-[0.86rem] text-ink-2">Line items registered in electronic shipping notice</p>
        </div>
        <span className="rounded-full bg-surface-2 px-3 py-1 text-[0.84rem] font-medium">
          {lines.length} Product Line{lines.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="thin-scroll mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left">
          <thead>
            <tr className="bg-surface-2 text-[0.78rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
              {['Product Desc', 'SKU Code', 'Quantity', 'Packs', 'Declared Net WT'].map(h => (
                <th key={h} className="px-3 py-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} className="text-[0.92rem]">
                <td className="px-3 py-4">{l.name}</td>
                <td className="px-3 py-4">
                  <span className="rounded bg-surface-2 px-1.5 py-0.5">{l.sku}</span>
                </td>
                <td className="px-3 py-4">
                  <input
                    type="number"
                    min={0}
                    value={l.qty}
                    aria-label={`Quantity line ${i + 1}`}
                    onChange={e => setLines(ls => ls.map((x, j) => (j === i ? {...x, qty: Math.max(0, Number(e.target.value))} : x)))}
                    className="w-20 rounded-md border border-transparent bg-transparent px-1 text-[1.15rem] font-semibold outline-none hover:border-line focus:border-brand"
                  />
                </td>
                <td className="px-3 py-4 text-ink-2">Bags ({BAG_KG}kg)</td>
                <td className="px-3 py-4">
                  <b>{fmt(l.qty * BAG_KG)} kg</b> <span className="text-[0.82rem] text-ink-2">({((l.qty * BAG_KG) / 1000).toFixed(2)} MT)</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {state?.step === 'info' ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button onClick={() => setLines(ls => [...ls, {name: 'Layer Feed 50kg', sku: 'LF- 050', qty: 0}])} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-surface-2 px-3 text-[0.92rem] font-semibold text-brand hover:bg-muted">
            <PlusCircle size={16} /> Add Another Product
          </button>
          <p className="ml-auto text-[0.9rem] text-ink-2">
            Total Units: <b className="text-[1.15rem] text-ink">{fmt(total)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.15rem] text-ink">{((total * BAG_KG) / 1000).toFixed(2)} MT</b>
          </p>
        </div>
      ) : null}
    </section>
  );

  return (
    <Modal open={!!state} onClose={onClose} label={state?.step === 'docs' ? 'Mandatory compliance documents' : 'Shipment information'} className="max-w-[1100px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-7">
        {state?.step === 'info' ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <Truck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.15rem] font-semibold">Shipment Information</h3>
                  <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.84rem] font-bold text-[#c2410c] dark:text-orange">{m.shipment}</span>
                </div>
                <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <Info k="Recipient / Facility" v={m.recipient} sub={m.recipientSub} />
                  <Info
                    k="Purchase Order Number"
                    v={
                      <span className="inline-flex items-center gap-1">
                        {m.po}
                        <button aria-label="Copy PO number" onClick={() => (navigator.clipboard?.writeText(m.po), toast.success('Copied', m.po))} className="text-ink-2 hover:text-brand">
                          <Copy size={14} />
                        </button>
                      </span>
                    }
                    sub="inbound consignment"
                  />
                  <Info
                    k="Expected Arrival Window"
                    v={m.eta}
                    sub={
                      <span className="inline-flex items-center gap-1 font-medium text-brand">
                        <AlarmClock size={13} /> ETA within 15 mins
                      </span>
                    }
                  />
                  <Info
                    k="Vehicle Type & Registration"
                    v={
                      <>
                        <span className="mr-2 rounded bg-surface-2 px-1.5 py-0.5 text-[0.86rem] font-medium">{m.vehicleType}</span>
                        {m.vehicle}
                      </>
                    }
                    sub="Tare Weight Record Available"
                  />
                  <Info k="Authorized Driver" v={m.driver} sub={`Mobile: ${m.mobile}`} />
                  <Info k="Assigned Intake Location" v={m.location} sub="Mother WH – Eluru Inbound" />
                </div>
              </section>
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <BadgeCheck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.15rem] font-semibold">Document Verification</h3>
                  <span className="rounded-md bg-red px-2 py-1 text-[0.84rem] font-bold text-white">
                    {m.docs.length}/{m.docs.length} verified
                  </span>
                </div>
                <p className="mt-3 text-[0.9rem] text-ink-2">Statutory and transport compliance documents successfully processed via OCR and validated.</p>
                <ul className="mt-3 space-y-2">
                  {m.docs.map(doc => (
                    <li key={doc.name} className="flex items-center gap-3 rounded-xl bg-green-soft/70 px-3 py-2.5">
                      <CircleCheck size={18} className="shrink-0 text-green" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.92rem] font-semibold">{doc.name}</p>
                        <p className="truncate text-[0.82rem] text-ink-2">{doc.file}</p>
                      </div>
                      <button aria-label={`Preview ${doc.name}`} onClick={() => toast.info(`Preview · ${doc.name}`, 'Sample data has no file attached (prototype).')} className="text-ink-2 hover:text-brand">
                        <Eye size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="mt-4">{manifest}</div>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button onClick={() => onStep('docs')} className="h-12 rounded-lg bg-surface-2 px-8 font-semibold tracking-wide text-ink-2 hover:bg-muted">
                Edit Documents Checklist
              </button>
              <button onClick={onArrive} className="h-12 rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-14 text-[1.05rem] font-semibold text-white hover:brightness-105">
                Vehicle Gate Arrive
              </button>
            </div>
          </>
        ) : (
          <>
            {manifest}
            <section className="mt-5">
              <div className="flex flex-wrap items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-soft text-brand">
                  <BadgeCheck size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[1.15rem] font-semibold">Mandatory Compliance Documents</h3>
                  <p className="text-[0.88rem] text-ink-2">Gate entry permits are conditionally generated upon file verification</p>
                </div>
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.86rem] font-semibold', ready === m.compliance.length ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber')}>
                  <CircleCheck size={15} /> {ready === m.compliance.length ? 'Ready' : 'Pending'} ({ready} of {m.compliance.length} mandatory files attached)
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {m.compliance.map(c => {
                  const on = checked.includes(c.name);
                  return (
                    <li key={c.name} className="flex items-center gap-3 rounded-xl bg-surface-2 px-4 py-3">
                      <input type="checkbox" checked={on} aria-label={c.name} onChange={() => setChecked(s => (on ? s.filter(x => x !== c.name) : [...s, c.name]))} className="size-5 accent-brand" />
                      <FileText size={18} className="shrink-0 text-brand" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.9rem] font-semibold">{c.name}</p>
                        <p className="text-[0.84rem] text-ink-2">{c.sub}</p>
                      </div>
                      <button onClick={() => toast.info(`Preview · ${c.name}`, 'Sample data has no file attached (prototype).')} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface px-4 text-[0.9rem] text-ink-2 shadow-card hover:text-brand">
                        <Eye size={15} /> Preview
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button onClick={onRequest} className="h-12 rounded-lg bg-surface-2 px-8 font-semibold tracking-wide text-ink-2 hover:bg-muted">
                Request Missing Documents
              </button>
              <button
                onClick={() => (ready ? onReview() : toast.error('Tick the attached documents', 'Mark at least one mandatory file as attached before review.'))}
                className="inline-flex h-12 items-center gap-3 rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-14 text-[1.05rem] font-semibold text-white hover:brightness-105">
                Review ASN <ArrowRight size={18} />
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

const Info = ({k, v, sub}: {k: string; v: ReactNode; sub?: ReactNode}) => (
  <div>
    <p className="text-[0.8rem] font-semibold tracking-[0.04em] text-ink uppercase">{k}</p>
    <p className="mt-0.5 text-[1.02rem] font-semibold">{v}</p>
    {sub ? <p className="text-[0.88rem] text-ink-2">{sub}</p> : null}
  </div>
);
