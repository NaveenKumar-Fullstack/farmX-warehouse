'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {CheckCheck, ClipboardCheck, Eye, FileText, ShieldCheck, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {AttachDocDialog, BlockDialog, DocPreviewDialog, NotifyVendorDialog, UnblockDialog, VerifyDocDialog} from '@/components/gate/entries/EntryDialogs';
import {ChangeVehicle, EntryPicker, EntryStepBar, entryHref, human, kgText, useEntryParam} from '@/components/gate/entries/EntryKit';
import {FlowHead, gateCrumbs, KV} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {gateEntriesRepository as repo, type DocView} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

const PATH = '/gate/documents';
const head = <FlowHead crumbs={gateCrumbs('Gate Document Verification')} icon={<ClipboardCheck size={24} />} title="Gate Document Verification" subtitle="Verify and validate vehicle and shipment documents before gate approval." />;

/** Figma "Gate Document Verification" (W5.06). */
export default function GateDocumentsPage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <DocumentsRoute />
    </Suspense>
  );
}

function DocumentsRoute() {
  const id = useEntryParam();
  return <div className="space-y-5">{head}{id ? <Documents id={id} /> : <EntryPicker path={PATH} tabs={['AT_GATE', 'BLOCKED']} title="Pick a vehicle to verify" />}</div>;
}

type Dialog = {kind: 'verify'; doc: DocView} | {kind: 'attach'; docType: DocView['docType']} | {kind: 'preview'; docId: string} | {kind: 'request' | 'block' | 'unblock'} | null;

function Documents({id}: {id: string}) {
  const can = useCan();
  const entry = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const res = useLoad(sig => repo.documents(id, {signal: sig}), [id]);
  const all = useWrite();
  const [dialog, setDialog] = useState<Dialog>(null);
  const e = entry.data;
  const d = res.data;
  if ((res.status === 'error' && !d) || (entry.status === 'error' && !e)) return <ApiErrorState error={res.error ?? entry.error} onRetry={() => (res.retry(), entry.retry())} />;
  if (!d || !e) return <PageSkeleton />;
  const reload = () => (res.retry(), entry.retry());
  const h = d.header;
  const title = `${h.vehicleDisplay} · ${h.entryNo}`;
  const pending = d.items.filter(x => x.status === 'PENDING');
  const missingTypes = d.clearance.missing.filter(t => !d.items.some(x => x.docType === t));
  const blockable = ['ARRIVED', 'WEIGHED_IN', 'APPROVED'].includes(e.status);
  const tone = d.clearance.hint.tone === 'success' ? 'border-green/15 bg-green-soft/70 text-[#0f6b4f] dark:text-green' : d.clearance.hint.tone === 'danger' ? 'border-[#f3b8ad] bg-red-soft/60 text-[#d33a2c]' : 'border-[#f6cdb5] bg-orange-soft/60 text-[#9a3412] dark:text-orange';

  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="flex flex-1 items-center gap-2 text-[1.15rem] font-semibold">
                <Truck size={18} className="text-brand" /> Vehicle &amp; Shipment Summary
              </h2>
              <ChangeVehicle path={PATH} />
            </div>
            <div className="mt-4 flex flex-wrap gap-5">
              <AssetImage name="truckPhoto" sizes="240px" className="-scale-x-100 h-[136px] w-[210px] rounded-xl object-cover" />
              <div className="grid min-w-[300px] flex-1 grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-[repeat(3,auto)] [&_p:last-child]:text-[0.88rem] [&_p:last-child]:whitespace-nowrap">
                <KV k="Vehicle No." v={h.vehicleDisplay} />
                <KV k="Shipment No." v={h.shipmentNo} />
                <KV k="Expected Qty" v={e.load ? `${e.load.units} units` : '—'} />
                <KV k="Driver Name" v={h.driverName} />
                <KV k="PO No." v={h.poRef ?? '—'} />
                <KV k="Gross" v={kgText(h.grossKg)} />
                <KV k="Transporter" v={e.transporterName ?? '—'} />
                <KV k="Vendor" v={e.origin?.vendorName ?? '—'} />
                <KV k="Bay" v={h.bay ?? '—'} />
              </div>
            </div>
          </section>

          <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex flex-1 items-center gap-2 text-[1.15rem] font-semibold">
                <FileText size={18} className="text-brand" /> Document Verification
              </h2>
              <span className="rounded-full border border-line px-2.5 py-1 text-[0.78rem] font-semibold">{d.kpis.requiredFiles.value} Required</span>
              <span className="rounded-full bg-green-soft px-2.5 py-1 text-[0.78rem] font-semibold text-green">{d.kpis.verified.value} Verified</span>
              {d.kpis.pending.value ? <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[0.78rem] font-semibold text-amber">{d.kpis.pending.value} Pending</span> : null}
              {d.kpis.blocked.value ? <span className="rounded-full bg-red-soft px-2.5 py-1 text-[0.78rem] font-semibold text-red">{d.kpis.blocked.value} Rejected</span> : null}
            </div>
            <ul className="mt-4 space-y-2.5">
              {d.items.map(x => {
                const ok = x.status === 'VERIFIED' || x.status === 'EXEMPTED';
                return (
                  <li key={x.id} className={cn('flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5', ok && !x.expired ? 'border-line' : 'border-[#f5a46a] bg-orange-soft/50')}>
                    <div className="min-w-[200px] flex-1">
                      <p className="font-semibold">
                        {x.label}
                        {x.required ? <span className="ml-1 text-[0.74rem] text-[#c2410c]">required</span> : null}
                      </p>
                      <p className="text-[0.76rem] font-medium tracking-wide text-ink-2">
                        {x.refNo ?? '—'}
                        {x.validUntil ? ` · valid until ${x.validUntil}` : ''}
                        {x.carriedForward ? ' · carried forward' : ''}
                      </p>
                    </div>
                    <span className="min-w-[160px] flex-1 text-[0.84rem] text-ink-2">{x.fileName ? `${x.fileName}${x.sizeLabel ? ` (${x.sizeLabel})` : ''}` : 'No file'}</span>
                    <span className={cn('rounded-full px-3 py-1 text-[0.78rem] font-semibold', x.expired ? 'bg-red-soft text-red' : x.status === 'VERIFIED' ? 'bg-green-soft text-[#0f6b4f] dark:text-green' : x.status === 'EXEMPTED' ? 'bg-blue-soft text-blue' : x.status === 'REJECTED' ? 'bg-red-soft text-red' : 'bg-amber-soft text-amber')}>{x.expired ? 'Expired' : human(x.status)}</span>
                    {x.hasFile ? (
                      <button onClick={() => setDialog({kind: 'preview', docId: x.id})} aria-label={`Preview ${x.label}`} className="grid size-8 place-items-center rounded-md border border-line hover:border-brand hover:text-brand">
                        <Eye size={15} />
                      </button>
                    ) : null}
                    {can('gate.operate') && (x.action === 'VERIFY' || x.status === 'REJECTED') ? (
                      <button onClick={() => setDialog({kind: 'verify', doc: x})} className="h-8 rounded-md border border-line bg-surface px-3 text-[0.84rem] font-semibold hover:border-brand hover:text-brand">
                        Verify
                      </button>
                    ) : null}
                  </li>
                );
              })}
              {missingTypes.map(t => (
                <li key={t} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#f5a46a] bg-orange-soft/50 px-3.5 py-2.5">
                  <p className="min-w-[200px] flex-1 font-semibold">{human(t)}</p>
                  <span className="rounded-full bg-red-soft px-3 py-1 text-[0.78rem] font-semibold text-red">Missing</span>
                  {can('gate.operate') ? (
                    <button onClick={() => setDialog({kind: 'attach', docType: t})} className="h-8 rounded-md border border-line bg-surface px-3 text-[0.84rem] font-semibold hover:border-brand hover:text-brand">
                      Attach
                    </button>
                  ) : null}
                </li>
              ))}
              {d.items.length === 0 && missingTypes.length === 0 ? <li className="text-[0.88rem] text-ink-2">No documents on this shipment.</li> : null}
            </ul>
          </section>
        </div>

        <aside className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-[1.15rem] font-semibold">
            <ShieldCheck size={18} className="text-brand" /> Verification Decision
          </h2>
          <div className={cn('mt-4 rounded-xl border px-4 py-3', tone)}>
            <p className="flex items-center gap-2 font-semibold">
              <CheckCheck size={17} /> {d.clearance.hint.title}
            </p>
            <p className="mt-0.5 pl-6 text-[0.8rem] font-medium">{d.clearance.hint.text}</p>
          </div>
          {d.clearance.missing.length ? (
            <div className="mt-3 rounded-xl border border-[#f6cdb5] bg-orange-soft/60 px-4 py-3">
              <p className="font-semibold text-[#d33a2c]">Missing or rejected</p>
              {d.clearance.missing.map(m => (
                <p key={m} className="text-[0.82rem] text-[#d33a2c]">
                  • {human(m)}
                </p>
              ))}
            </div>
          ) : null}
          {e.block ? <p className="mt-3 rounded-xl bg-red-soft px-4 py-2.5 text-[0.86rem] font-semibold text-red">Blocked: {human(e.block.reason)} · {e.block.statusDetail}</p> : null}
          <p className="mt-4 font-semibold">Choose Next Action</p>
          <div className="mt-2 space-y-2.5">
            {can('gate.operate') && pending.length ? (
              <button
                disabled={all.busy}
                onClick={() => all.run(k => repo.verifyDocuments(id, {}, k), {success: 'Papers checked', reload}).then(r => r && reload())}
                className="w-full rounded-xl bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-3 py-2.5 text-left text-white transition hover:brightness-105 disabled:opacity-60">
                <span className="block text-[0.9rem] font-semibold">Verify all pending papers ({pending.length}) →</span>
                <span className="block text-[0.78rem] opacity-90">Expired e-way bills are rejected; missing papers block the entry.</span>
              </button>
            ) : null}
            <Link href={entryHref('/gate/approval', id)} className={cn('block w-full rounded-xl border px-3 py-2.5 text-left transition', d.clearance.complete ? 'border-brand bg-orange-soft/50' : 'border-line opacity-70')}>
              <span className="block text-[0.9rem] font-semibold">Continue to Gate Approval →</span>
              <span className="block text-[0.78rem] text-ink-2">{d.clearance.complete ? 'All required documents are in order.' : 'Approval needs every required document verified.'}</span>
            </Link>
            {can('gate.operate') && d.clearance.missing.length ? (
              <button onClick={() => setDialog({kind: 'request'})} className="w-full rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand">
                <span className="block text-[0.88rem] font-semibold">Request Missing Documents →</span>
                <span className="block text-[0.76rem] text-ink-2">Recorded on the ASN for the vendor</span>
              </button>
            ) : null}
            {can('gate.operate') && blockable ? (
              <button onClick={() => setDialog({kind: 'block'})} className="w-full rounded-xl border border-[#f3b8ad] bg-red-soft/50 px-3 py-2.5 text-left hover:border-red">
                <span className="block text-[0.88rem] font-semibold text-[#d33a2c]">Block Vehicle at Gate →</span>
                <span className="block text-[0.76rem] text-ink-2">Hold at gate pending documents</span>
              </button>
            ) : null}
            {can('gate.approve') && e.status === 'BLOCKED' ? (
              <button onClick={() => setDialog({kind: 'unblock'})} className="w-full rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand">
                <span className="block text-[0.88rem] font-semibold">Unblock Vehicle →</span>
                <span className="block text-[0.76rem] text-ink-2">Resume where the entry paused</span>
              </button>
            ) : null}
          </div>
        </aside>
      </div>

      {dialog?.kind === 'verify' ? <VerifyDocDialog doc={dialog.doc} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog?.kind === 'attach' ? <AttachDocDialog shipmentId={h.shipmentId} docType={dialog.docType} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog?.kind === 'preview' ? <DocPreviewDialog docId={dialog.docId} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'request' ? <NotifyVendorDialog entryId={id} missing={d.clearance.missing} title={title} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === 'block' ? <BlockDialog entryId={id} title={title} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog?.kind === 'unblock' ? <UnblockDialog entryId={id} title={title} onClose={() => setDialog(null)} onDone={reload} /> : null}
    </>
  );
}
