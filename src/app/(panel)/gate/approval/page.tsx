'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {AlertTriangle, ArrowRight, Ban, BadgeCheck, CircleCheck, CircleX, ClipboardList, FileText, Lock, Scale, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {BlockDialog, UnblockDialog} from '@/components/gate/entries/EntryDialogs';
import {ChangeVehicle, dtText, EntryPicker, EntryStepBar, entryHref, firstError, human, kgText, signedKg, useEntryParam, useWh} from '@/components/gate/entries/EntryKit';
import {Card, FlowHead, gateCrumbs, KV} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {gateEntriesRepository as repo, SEAL_CONDITIONS, type EntryView, type SealCondition} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

const PATH = '/gate/approval';
const badge = (tone: 'green' | 'red' | 'grey', text: string) => <span className={cn('rounded-md px-2 py-1 text-[0.76rem] font-semibold', tone === 'green' ? 'bg-green-soft text-[#0f6b4f] dark:text-green' : tone === 'red' ? 'bg-red-soft text-[#d33a2c]' : 'bg-muted text-ink-2')}>{text}</span>;
const head = <FlowHead crumbs={gateCrumbs('Gate Approval / Decision')} icon={<Warehouse size={24} />} title="Gate Approval / Decision" subtitle="Review vehicle, documents, weighbridge and compliance, then take gate decision." />;

/** Figma "Gate Approval / Decision" (W5.06b/c). */
export default function GateApprovalPage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <ApprovalRoute />
    </Suspense>
  );
}

function ApprovalRoute() {
  const id = useEntryParam();
  return (
    <div className="space-y-5">
      {head}
      {id ? (
        <Decision id={id} />
      ) : (
        <>
          <EntryPicker path={PATH} tabs={['AT_GATE', 'BLOCKED']} title="Vehicles awaiting a gate decision" />
          <Inbox />
        </>
      )}
    </div>
  );
}

/** GET gate/approvals: pending manual weighments, weight holds, open security holds. */
function Inbox() {
  const wh = useWh();
  const res = useLoad(sig => (wh ? repo.approvals(wh, {signal: sig, limit: 20}) : Promise.resolve(null)), [wh]);
  if (!wh) return null;
  const d = res.data;
  if (res.status === 'error' && !d) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return null;
  const empty = !d.overrides.length && !d.holds.length && !d.securityHolds.length;
  return (
    <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
      <h2 className="text-[1.15rem] font-semibold">Supervisor inbox</h2>
      {empty ? <EmptyState title="Nothing waiting" body="Weight holds, manual weighments and security holds appear here." /> : null}
      {d.holds.length ? (
        <>
          <p className="mt-3 text-[0.86rem] font-semibold text-ink-2">Weight holds</p>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {d.holds.map(h => (
              <li key={h.entryId}>
                <Link href={entryHref('/gate/variance', h.entryId)} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[0.88rem] hover:bg-surface-2">
                  <span className="font-mono font-semibold">{h.vehicleDisplay}</span>
                  <span className="flex-1 text-ink-2">
                    {h.entryNo} · {human(h.reason)} · variance {signedKg(h.varianceKg)} (±{kgText(h.toleranceKg)})
                  </span>
                  <span className="text-ink-3">{dtText(h.heldAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {d.overrides.length ? (
        <>
          <p className="mt-3 text-[0.86rem] font-semibold text-ink-2">Manual weighments waiting for review</p>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {d.overrides.map(o => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[0.88rem]">
                <span className="font-mono font-semibold">{o.vehicleDisplay}</span>
                <span className="flex-1 text-ink-2">
                  {o.entryNo ?? '—'} · {o.kindLabel} {kgText(o.weightKg)} · {o.reason ?? '—'}
                  {o.mine ? ' · requested by you' : ''}
                </span>
                <span className="text-ink-3">{dtText(o.capturedAt)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[0.8rem] text-ink-3">The review of manual weighments is done outside the panel.</p>
        </>
      ) : null}
      {d.securityHolds.length ? (
        <>
          <p className="mt-3 text-[0.86rem] font-semibold text-ink-2">Open security holds</p>
          <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
            {d.securityHolds.map(s => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[0.88rem]">
                <span className="font-semibold">{s.subjectRef ?? human(s.subjectType)}</span>
                <span className="flex-1 text-ink-2">
                  {human(s.reason)} · {s.remarks ?? ''}
                </span>
                <span className="text-ink-3">{dtText(s.createdAt)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

type Dialog = 'approve' | 'block' | 'unblock' | 'seal' | null;

function Decision({id}: {id: string}) {
  const can = useCan();
  const res = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const docs = useLoad(sig => repo.documents(id, {signal: sig}), [id]);
  const rec = useLoad(sig => repo.reconciliation(id, {signal: sig}), [id]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const e = res.data;
  const d = docs.data;
  const r = rec.data;
  if (res.status === 'error' && !e) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!e) return <PageSkeleton />;
  const reload = () => (res.retry(), docs.retry(), rec.retry());
  const title = `${e.vehicleDisplay} · ${e.entryNo}`;
  const decidable = e.status === 'ARRIVED' || e.status === 'WEIGHED_IN';
  const approved = e.approval !== null && !['ARRIVED', 'WEIGHED_IN', 'BLOCKED'].includes(e.status);
  const sealEditable = ['ARRIVED', 'WEIGHED_IN', 'BLOCKED'].includes(e.status);
  const checks: [string, boolean | null][] = [
    ['Required documents verified', d ? d.clearance.complete : null],
    ['E-way bill in date', d ? !d.clearance.ewayExpired : null],
    ['Gross weight captured', e.weights.grossKg !== null],
    ['Vehicle matches the plan', e.plateMatched],
    ['Driver identity verified', e.driver.verified],
    ['Driving licence valid', e.driver.licenceValid],
    ...(e.reefer?.valid !== undefined && e.reefer?.valid !== null ? ([['Reefer temperature in range', e.reefer.valid]] as [string, boolean][]) : []),
    ['Seal checked', e.seal.condition === null ? false : e.seal.condition === 'INTACT'],
  ];
  const passCount = checks.filter(([, ok]) => ok === true).length;

  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />
      <section className="rise flex flex-wrap items-center gap-x-10 gap-y-3 rounded-[22px] border border-line bg-surface p-4 shadow-card">
        <AssetImage name="truckPhoto" sizes="120px" className="-scale-x-100 h-[68px] w-[112px] rounded-lg object-cover" />
        <KV k="Vehicle No." v={e.vehicleDisplay} className="[&_p:first-child]:normal-case" />
        <KV k="Vendor" v={e.origin?.vendorName ?? '—'} className="[&_p:first-child]:normal-case" />
        <KV k="Shipment No." v={e.shipmentNo || '—'} className="[&_p:first-child]:normal-case" />
        <KV k="PO No." v={d?.header.poRef ?? '—'} className="[&_p:first-child]:normal-case" />
        <KV k="Gate entry" v={e.entryNo} className="[&_p:first-child]:normal-case" />
        <ChangeVehicle path={PATH} />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <div className="space-y-5">
          <Card title="Document Verification" icon={<FileText size={18} />} badge={d ? badge(d.clearance.complete ? 'green' : 'red', d.clearance.complete ? 'Verified' : `${d.clearance.missing.length} open`) : null} className="rise">
            {docs.status === 'error' && !d ? <ApiErrorState error={docs.error} onRetry={docs.retry} /> : null}
            <div className="overflow-hidden rounded-xl border border-line">
              <div className="flex bg-surface-2 px-3 py-2.5 text-[0.84rem] font-medium text-ink-2">
                <span className="flex-1">Document</span>
                <span className="w-28">Status</span>
              </div>
              {(d?.items ?? []).map(doc => (
                <div key={doc.id} className="flex border-t border-line px-3 py-3 text-[0.86rem]">
                  <span className="flex-1">{doc.label}</span>
                  <span className={cn('inline-flex w-28 items-center gap-1 font-medium', doc.status === 'VERIFIED' || doc.status === 'EXEMPTED' ? 'text-[#0f6b4f] dark:text-green' : doc.status === 'REJECTED' || doc.expired ? 'text-red' : 'text-amber')}>
                    {doc.status === 'VERIFIED' || doc.status === 'EXEMPTED' ? <CircleCheck size={14} /> : <CircleX size={14} />} {doc.expired ? 'Expired' : human(doc.status)}
                  </span>
                </div>
              ))}
            </div>
            <Link href={entryHref('/gate/documents', id)} className="mt-2 inline-block text-[0.84rem] font-semibold hover:text-brand">
              Open document verification →
            </Link>
          </Card>
          <Card title="Seal Condition" icon={<Lock size={18} />} badge={badge(e.seal.condition === 'INTACT' ? 'green' : e.seal.condition ? 'red' : 'grey', e.seal.condition ? human(e.seal.condition) : 'Not checked')} className="rise">
            <div className="flex gap-4">
              {e.seal.photoUrl ? (
                <a href={e.seal.photoUrl} target="_blank" rel="noopener noreferrer" className="block h-[110px] w-[120px] shrink-0 overflow-hidden rounded-xl border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={e.seal.photoUrl} alt="Seal photo" className="size-full object-cover" />
                </a>
              ) : (
                <div className="grid h-[110px] w-[120px] shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-ink-3">
                  <Lock size={28} />
                </div>
              )}
              <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[0.86rem]">
                <dt className="text-ink-2">Seal No.</dt>
                <dd className="text-right font-bold">{e.seal.no ?? '—'}</dd>
                <dt className="text-ink-2">Condition</dt>
                <dd className="text-right font-bold">{e.seal.condition ? human(e.seal.condition) : '—'}</dd>
                <dt className="text-ink-2">Verified By</dt>
                <dd className="text-right font-bold">{e.seal.verifiedBy ? (e.seal.verifiedBy.name ?? '—') : '—'}</dd>
                <dt className="text-ink-2">Verified At</dt>
                <dd className="text-right font-bold">{dtText(e.seal.verifiedAt)}</dd>
              </dl>
            </div>
            {sealEditable && can('gate.operate') ? (
              <button onClick={() => setDialog('seal')} className="mt-3 h-9 rounded-md border border-line px-3 text-[0.84rem] font-semibold hover:border-brand">
                Record seal check
              </button>
            ) : null}
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Weighbridge Result" icon={<Scale size={18} />} badge={r?.result ? badge(r.result === 'WITHIN' ? 'green' : 'red', r.resultLabel) : badge('grey', e.weights.grossKg === null ? 'Awaiting gross' : 'Gross captured')} className="rise">
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  ['Gross Weight', e.weights.grossKg, ''],
                  ['Tare Weight', e.weights.tareKg, ''],
                  ['Net Weight', e.weights.netKg, 'border-[#f6dccb] bg-orange-soft/60 text-[#b4430d] dark:text-orange'],
                ] as const
              ).map(([k, val, cls]) => (
                <div key={k} className={cn('rounded-xl border border-line p-3', cls)}>
                  <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">{k}</p>
                  <p className="mt-1 text-[1.2rem] leading-tight font-semibold">{kgText(val)}</p>
                </div>
              ))}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-line p-3">
                <p className="text-[0.76rem] font-semibold tracking-wide text-ink-2">Expected Load</p>
                <p className="mt-1 text-[1.15rem] font-semibold">{kgText(r?.expectedLoadKg)}</p>
              </div>
              <div className={cn('rounded-xl border p-3', r?.result === 'BREACH' ? 'border-[#f3b8ad] bg-red-soft/60 text-[#b42318]' : 'border-green/15 bg-green-soft/60 text-[#0f6b4f] dark:text-green')}>
                <p className="text-[0.76rem] font-semibold tracking-wide">Variance</p>
                <p className="mt-1 text-[1.15rem] font-semibold">{r?.varianceKg === null || r === undefined ? 'After tare' : signedKg(r.varianceKg)}</p>
              </div>
            </div>
          </Card>
          <Card title="Compliance Checklist" icon={<ClipboardList size={18} />} badge={badge(passCount === checks.length ? 'green' : 'red', `${passCount} / ${checks.length} Compliant`)} className="rise">
            <ul>
              {checks.map(([c, ok]) => (
                <li key={c} className="flex items-center gap-2.5 border-b border-line py-2.5 text-[0.88rem] last:border-0">
                  {ok === true ? <CircleCheck size={15} className="shrink-0 text-[#0f6b4f] dark:text-green" /> : ok === false ? <CircleX size={15} className="shrink-0 text-red" /> : <span className="w-[15px] shrink-0 text-center text-ink-3">—</span>} {c}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <section className="rise space-y-3 rounded-[22px] border border-line bg-surface p-4 shadow-card">
          <div className={cn('rounded-xl border p-4', e.status === 'BLOCKED' || e.status === 'REJECTED' ? 'border-[#f3b8ad] bg-red-soft/60' : 'border-green/15 bg-green-soft/60')}>
            <p className={cn('flex items-center gap-2 text-[1.15rem] font-semibold', e.status === 'BLOCKED' || e.status === 'REJECTED' ? 'text-[#b42318]' : 'text-[#0f6b4f] dark:text-green')}>
              <BadgeCheck size={22} /> {approved ? 'Gate Entry Approved' : e.status === 'BLOCKED' ? 'Vehicle Blocked' : decidable ? 'Ready for Gate Decision' : e.statusLabel}
            </p>
            <p className="mt-1 pl-8 text-[0.86rem] text-ink-2">{approved ? `Approved ${dtText(e.approval?.at)}. Issue / print the inward gate pass and hand over to receiving.` : e.block ? `${e.block.statusDetail}. ${e.block.nextAction}.` : 'Approval needs every required document verified and the gross weight (when required).'}</p>
          </div>
          {decidable && can('gate.approve') ? (
            <button onClick={() => setDialog('approve')} className="flex w-full items-center gap-2 bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-4 py-3 text-left font-semibold text-white hover:brightness-105">
              <CircleCheck size={17} /> <span className="flex-1">Approve Gate Entry</span> <ArrowRight size={16} />
            </button>
          ) : null}
          {['ARRIVED', 'WEIGHED_IN', 'APPROVED'].includes(e.status) && can('gate.operate') ? (
            <button onClick={() => setDialog('block')} className="flex w-full items-center gap-2 border border-[#e2451a] px-4 py-3 text-left font-semibold text-[#b42318] hover:bg-red-soft/40">
              <Ban size={17} /> <span className="flex-1">Block / Hold Vehicle</span> <ArrowRight size={16} />
            </button>
          ) : null}
          {e.status === 'BLOCKED' && can('gate.approve') ? (
            <button onClick={() => setDialog('unblock')} className="flex w-full items-center gap-2 border border-line px-4 py-3 text-left font-semibold hover:border-brand">
              <CircleCheck size={17} /> <span className="flex-1">Unblock Vehicle</span> <ArrowRight size={16} />
            </button>
          ) : null}
          {['ARRIVED', 'WEIGHED_IN', 'BLOCKED', 'APPROVED'].includes(e.status) && can('gate.approve') ? (
            <Link href={entryHref('/gate/entry', id)} className="flex w-full items-center gap-2 border border-line px-4 py-3 text-left font-semibold hover:border-red hover:text-red">
              <CircleX size={17} /> <span className="flex-1">Reject (turn away)</span> <ArrowRight size={16} />
            </Link>
          ) : null}
          {approved ? (
            <Link href={entryHref('/gate/pass', id)} className="flex w-full items-center gap-2 border border-line px-4 py-3 text-left font-semibold hover:border-brand">
              <Warehouse size={17} /> <span className="flex-1">Gate Pass &amp; Handover</span> <ArrowRight size={16} />
            </Link>
          ) : null}
          {d && !d.clearance.complete ? (
            <div className="rounded-xl border border-[#f6dccb] bg-orange-soft/40 p-4">
              <p className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={17} /> {d.clearance.hint.title}
              </p>
              <p className="mt-1 pl-7 text-[0.84rem] text-ink-2">{d.clearance.hint.text}</p>
            </div>
          ) : null}
          <p className="border-t border-line pt-3 text-[0.86rem] text-ink-2">Approved Path (Next Step)</p>
          <div className="flex items-center gap-3">
            <span className="flex-1 rounded-md bg-green-soft/70 px-3 py-2 text-center text-[0.86rem] font-semibold text-[#0f6b4f] dark:text-green">After Approval</span>
            <ArrowRight size={16} className="text-brand" />
            <Link href="/gate/dock" className="flex-1 rounded-md bg-orange-soft/70 px-3 py-2 text-center text-[0.86rem] font-medium text-ink-2 hover:text-brand">
              Dock Scheduling Board
            </Link>
          </div>
        </section>
      </div>

      {dialog === 'approve' ? <ApproveDialog e={e} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog === 'block' ? <BlockDialog entryId={id} title={title} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog === 'unblock' ? <UnblockDialog entryId={id} title={title} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog === 'seal' ? <SealDialog e={e} onClose={() => setDialog(null)} onDone={reload} /> : null}
    </>
  );
}

/** POST gate/entries/{id}/approve (gate.approve) -> APPROVED + inward gate pass. */
function ApproveDialog({e, onClose, onDone}: {e: EntryView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [remarks, setRemarks] = useState('');
  const [verified, setVerified] = useState(e.driver.verified);
  const [ewayNo, setEwayNo] = useState('');
  const [ewayUntil, setEwayUntil] = useState('');
  const eway = ewayNo.trim() || ewayUntil;
  const ewayBad = !!eway && (ewayNo.trim().length < 4 || !ewayUntil);
  const go = () =>
    w
      .run(k => repo.approve(e.id, {remarks: remarks.trim() || null, driverVerified: verified, ewayBill: eway ? {refNo: ewayNo.trim(), validUntil: ewayUntil} : null}, k), {success: 'Gate entry approved · inward pass issued', reload: onDone})
      .then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Final gate approval" sub={`${e.vehicleDisplay} · ${e.entryNo}`} primary="Approve entry" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={ewayBad}>
      <FlowField label="E-way bill (record it here if not yet verified)">
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={ewayNo} onChange={x => setEwayNo(x.target.value)} maxLength={60} placeholder="E-way bill no." className={fieldCls} aria-label="E-way bill number" />
          <input type="date" value={ewayUntil} onChange={x => setEwayUntil(x.target.value)} className={fieldCls} aria-label="E-way bill valid until" />
        </div>
      </FlowField>
      <label className="flex items-center gap-2 font-semibold">
        <input type="checkbox" checked={verified} onChange={x => setVerified(x.target.checked)} /> Driver identity verified
      </label>
      <FlowField label="Decision remarks">
        <input value={remarks} onChange={x => setRemarks(x.target.value)} maxLength={500} className={fieldCls} aria-label="Remarks" />
      </FlowField>
    </FieldModal>
  );
}

/** Seal check: photo uploaded first (gate_document receipt), then PATCH gate/entries/{id} {seal}. */
function SealDialog({e, onClose, onDone}: {e: EntryView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [condition, setCondition] = useState<SealCondition>(e.seal.condition ?? 'INTACT');
  const [sealNo, setSealNo] = useState(e.seal.no ?? '');
  const [photo, setPhoto] = useState<File | null>(null);
  const go = () =>
    w
      .run(
        async k => {
          const photoReceipt = photo ? await repo.upload(photo) : null;
          return repo.patch(e.id, {expectedVersion: e.version, seal: {condition, photoReceipt}, ...(sealNo.trim() !== (e.seal.no ?? '') ? {sealNo: sealNo.trim() || null} : {})}, k);
        },
        {success: 'Seal check recorded', reload: onDone},
      )
      .then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Seal check" sub={`${e.vehicleDisplay} · you are recorded as the verifier`} primary="Save seal check" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)}>
      <FlowField label="Seal number">
        <input value={sealNo} onChange={x => setSealNo(x.target.value)} maxLength={40} className={fieldCls} aria-label="Seal number" />
      </FlowField>
      <FlowField label="Condition" required>
        <select value={condition} onChange={x => setCondition(x.target.value as SealCondition)} className={fieldCls} aria-label="Condition">
          {SEAL_CONDITIONS.map(c => (
            <option key={c} value={c}>
              {human(c)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Seal photo">
        <input type="file" accept=".jpg,.jpeg,.png,.pdf" onChange={x => setPhoto(x.target.files?.[0] ?? null)} className="block w-full text-[0.9rem]" aria-label="Seal photo" />
      </FlowField>
    </FieldModal>
  );
}
