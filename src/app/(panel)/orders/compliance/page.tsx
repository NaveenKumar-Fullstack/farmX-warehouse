'use client';
import {useRef, useState} from 'react';
import {AlertTriangle, Ban, BookOpen, CheckCircle2, CircleCheck, Download, ExternalLink, FileCheck2, FileText, FlaskConical, Hourglass, Landmark, MessageCircle, Pause, Search, ShieldCheck, Upload, UserRoundCheck, XCircle} from 'lucide-react';
import {Box, OpsHead, Tag, downloadCsv, rupee} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Order = OpsDb['compliance']['queue'][number];
type Check = Order['checks'][number];
const OK = ['Verified', 'Verified Auto', 'Cleared'];
const TAG_TONE: Record<string, 'orange' | 'blue' | 'red' | 'green' | 'grey'> = {'ACTIVE CHECK': 'orange', 'RX VERIFIED': 'blue', 'PERMIT EXPIRED': 'red', APPROVED: 'green', FLAGGED: 'red'};

function CheckStatus({c}: {c: Check}) {
  if (OK.includes(c.status))
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-soft px-2.5 py-1 text-[0.8rem] font-semibold text-blue">
        <CircleCheck size={14} /> {c.status}
      </span>
    );
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.8rem] font-semibold text-white', c.status === 'Rejected' ? 'bg-red' : 'bg-[#b23a0b]')}>
      <AlertTriangle size={14} /> {c.status}
    </span>
  );
}

export default function CompliancePage() {
  const {data: d, update, status, error, retry} = useOps('compliance');
  const [tab, setTab] = useState<'Pending' | 'Approved' | 'Rejected'>('Pending');
  const [q, setQ] = useState('');
  const [waiver, setWaiver] = useState(false);
  const [waiverCode, setWaiverCode] = useState('');
  const [doc, setDoc] = useState<{order: Order; check: Check} | null>(null);
  const [confirm, setConfirm] = useState<'' | 'reject' | 'hold'>('');
  const fileRef = useRef<HTMLInputElement>(null);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const list = d.queue.filter(o => o.status === tab && (!q.trim() || `${o.id} ${o.client}`.toLowerCase().includes(q.trim().toLowerCase())));
  const o = d.queue.find(x => x.id === d.active) ?? d.queue[0]!;
  const done = o.checks.filter(c => OK.includes(c.status)).length;
  const blocked = o.checks.some(c => c.status === 'Rejected');
  const canApprove = o.status === 'Pending' && !blocked && (done === o.checks.length || (waiver && /^F19-\d{4,}$/i.test(waiverCode.trim())));
  const counts = {Pending: d.queue.filter(x => x.status === 'Pending').length, Approved: d.approvedArchive + d.queue.filter(x => x.status === 'Approved').length, Rejected: d.queue.filter(x => x.status === 'Rejected').length};

  const setOrder = (patch: Partial<Order>) => update(x => ({...x, queue: x.queue.map(y => (y.id === o.id ? {...y, ...patch} : y))}));
  const setCheck = (i: number, patch: Partial<Check>) => setOrder({checks: o.checks.map((c, j) => (j === i ? {...c, ...patch} : c))});
  const pickNext = () => {
    const next = d.queue.find(x => x.status === 'Pending' && x.id !== o.id);
    if (next) update(x => ({...x, active: next.id}));
  };
  const approve = () => {
    setOrder({status: 'Approved', tag: 'APPROVED', note: waiver && done < o.checks.length ? `Released under Form 19 waiver ${waiverCode.trim()}` : 'All checks cleared'});
    toast.success('Approved & released to FEFO', `${o.id} · pick list generated`);
    setWaiver(false);
    setWaiverCode('');
    pickNext();
  };
  const upload = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name) || f.size > 10 * 1024 * 1024) return toast.error('Use a PDF / JPG / PNG up to 10MB');
    const i = o.checks.findIndex(c => c.status === 'Pending Upload');
    if (i < 0) return toast.info('No document is pending for this order');
    setCheck(i, {status: 'Verified', detail: `${o.checks[i]!.rule} • Farmer end-user declaration uploaded (${f.name}) • Verified by OCR`});
    toast.success('Declaration uploaded', `${f.name} verified`);
  };

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-[0.86rem]">
        <span className="text-ink-2">Core Operations › Order Fulfilment › <b className="text-brand">Compliance Check</b></span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-red-soft/60 px-2 py-0.5 text-red">● Auto-audit SLA: {d.auditSla}</span>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-soft px-2 py-0.5 text-blue">State Portal Sync: {d.portal}</span>
      </div>
      <OpsHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="rounded-md bg-[#b23a0b] px-2 py-1 text-[0.8rem] font-semibold tracking-wider text-white uppercase">Mandatory Gate</span>
            Compliance &amp; Regulatory Verification
          </span>
        }
        subtitle="Module W3.16 • Agrochemical & veterinary drugs — verify veterinary prescriptions, state drug controller licences, restricted agrochemical permits, and batch lab COA prior to release for FEFO picking."
        actions={
          <>
            <a href="https://www.cdsco.gov.in" target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.88rem] font-semibold">
              <ShieldCheck size={16} /> Regulatory Registry
            </a>
            <button onClick={() => (downloadCsv('farmx-compliance-audit.csv', ['Order', 'Client', 'Status', 'Check', 'Result', 'Detail'], d.queue.flatMap(x => x.checks.map(c => [x.id, x.client, x.status, c.type, c.status, c.detail]))), toast.success('Audit log exported'))} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.88rem] font-semibold">
              <Download size={16} /> Export Audit Log
            </button>
          </>
        }
      />

      <Box className="flex flex-wrap items-center gap-2 p-2">
        {(
          [
            ['Pending', 'Pending Verification', Hourglass],
            ['Approved', 'Approved Compliance', CheckCircle2],
            ['Rejected', 'Rejected / Flagged', XCircle],
          ] as const
        ).map(([id, l, I]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-11 items-center gap-2 rounded-xl px-4 text-[0.88rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2 hover:bg-muted')}>
            <I size={16} /> {l} <span className={cn('rounded-md px-1.5 text-[0.72rem]', tab === id ? 'bg-white/25' : id === 'Rejected' ? 'bg-red-soft text-red' : 'bg-muted')}>{counts[id]}</span>
          </button>
        ))}
        <label className="ml-auto flex h-10 min-w-48 items-center gap-2 rounded-lg bg-surface-2 px-3">
          <Search size={15} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Order or client…" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
        </label>
        <span className="rounded-lg bg-surface-2 px-3 py-2 text-[0.86rem] font-semibold">CW01 - Central</span>
      </Box>

      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {list.length ? (
          list.map(x => (
            <button key={x.id} onClick={() => update(y => ({...y, active: x.id}))} className={cn('w-64 shrink-0 rounded-xl border bg-surface p-3 text-left shadow-card transition', x.id === o.id ? 'border-brand ring-2 ring-brand/20' : 'border-line hover:border-line-strong')}>
              <p className="flex items-center justify-between text-[0.74rem] font-bold">
                <span className="text-brand">{x.id}</span> <Tag tone={TAG_TONE[x.tag] ?? 'grey'}>{x.tag}</Tag>
              </p>
              <p className="mt-1 truncate font-semibold">{x.client}</p>
              <p className="flex justify-between text-[0.82rem] text-ink-2">
                {x.skus} SKUs ({x.restricted} Restricted) <b className="text-ink">{rupee(x.value)}</b>
              </p>
            </button>
          ))
        ) : (
          <p className="py-4 text-[0.9rem] text-ink-2">No orders in this queue.</p>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <div className="space-y-5">
          <Box className="p-5">
            <div className="flex flex-wrap items-start gap-4">
              <div>
                <p className="text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">Consignment inspection</p>
                <p className="text-[1.5rem] font-bold">{o.id}</p>
              </div>
              <div>
                <p className="text-[0.8rem] font-semibold text-[#c2410c]">● FEFO Gate Guard #04</p>
                <span className={cn('mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.86rem] font-semibold', o.status === 'Approved' ? 'bg-green-soft text-green' : o.status === 'Rejected' ? 'bg-red-soft text-red' : 'bg-orange-soft text-[#b23a0b]')}>
                  {o.status === 'Pending' ? <AlertTriangle size={15} /> : o.status === 'Approved' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  {o.status === 'Pending' ? 'Compliance Pending (Action Required)' : o.status === 'Approved' ? 'Released to FEFO' : 'Quarantined'}
                </span>
              </div>
              <div className="ml-auto flex items-start gap-3 rounded-xl bg-blue-soft/50 p-3">
                <FileCheck2 size={20} className="text-red" />
                <span>
                  <b className="block">{o.client}</b>
                  <span className="text-[0.84rem] text-ink-2">
                    {o.place} • Account ID: {o.account}
                  </span>
                </span>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-surface-2 p-4 text-[0.88rem] sm:grid-cols-4">
              <div>
                <p className="text-ink-2 uppercase">Order value</p>
                <b>{rupee(o.value, 2)}</b>
              </div>
              <div>
                <p className="text-ink-2 uppercase">Total SKUs</p>
                <b>{o.skus} Items</b> <span className="text-ink-2">({o.units} Units)</span>
              </div>
              <div>
                <p className="text-ink-2 uppercase">Hazard / Restricted</p>
                <b className="text-red">{o.restricted} Restricted Items</b>
              </div>
              <div>
                <p className="text-ink-2 uppercase">Dispatch cutoff</p>
                <b>⏱ {o.cutoff}</b>
              </div>
            </div>
          </Box>

          <Box className="overflow-hidden">
            <div className="flex flex-wrap items-start gap-3 p-5">
              <FileText size={20} className="text-brand" />
              <div className="flex-1">
                <p className="text-[1.1rem] font-semibold">Mandatory Compliance Checklist</p>
                <p className="text-[0.86rem] text-ink-2">All statutory checks must clear before order can transition to FEFO Allocation &amp; Pick List generation.</p>
              </div>
              <span className="rounded-lg bg-blue-soft px-3 py-1.5 text-[0.8rem] font-semibold">
                {done} of {o.checks.length} Completed ({Math.round((done / o.checks.length) * 100)}%)
              </span>
            </div>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[0.88rem]">
                <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
                  <tr>
                    <th className="px-5 py-3">Requirement type</th>
                    <th className="px-3 py-3">Statutory rule / detail</th>
                    <th className="px-3 py-3">Verification status</th>
                    <th className="px-5 py-3">Evidence / document</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {o.checks.map((c, i) => {
                    const bad = !OK.includes(c.status);
                    return (
                      <tr key={c.type} className={cn(bad && 'bg-orange-soft/40')}>
                        <td className="px-5 py-4 align-top">
                          <b className={cn('block', bad && 'text-[#b23a0b]')}>{c.type}</b>
                          <span className="text-[0.8rem] text-ink-2">{c.law}</span>
                        </td>
                        <td className="max-w-[260px] px-3 py-4 align-top">
                          <b className="block">{c.rule}</b>
                          <span className={cn('text-[0.8rem]', bad ? 'text-[#b23a0b]' : 'text-ink-2')}>{c.detail}</span>
                        </td>
                        <td className="px-3 py-4 align-top">
                          <CheckStatus c={c} />
                        </td>
                        <td className="px-5 py-4 align-top">
                          {c.status === 'Pending Upload' ? (
                            <span className="flex flex-col items-start gap-1.5">
                              <span className="text-[0.82rem] text-ink-2 italic">Awaiting End-user Form</span>
                              <button onClick={() => toast.success('Request sent on WhatsApp', `${o.client} · declaration form link`)} className="inline-flex items-center gap-1 font-semibold text-[#b23a0b]">
                                <MessageCircle size={15} /> Request via WhatsApp
                              </button>
                            </span>
                          ) : c.status === 'Rejected' ? (
                            <button onClick={() => (setCheck(i, {status: 'Verified Auto', detail: 'Renewed licence re-checked on State Drugs Portal • Valid'}), toast.success('Licence re-verified'))} className="inline-flex items-center gap-1 rounded-lg bg-surface px-3 py-1.5 font-semibold shadow-card">
                              Re-check portal
                            </button>
                          ) : (
                            <button onClick={() => setDoc({order: o, check: c})} className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 font-semibold shadow-card">
                              <FileText size={15} /> View {c.doc} <ExternalLink size={13} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="flex flex-wrap items-center gap-2 bg-blue-soft/40 px-5 py-3 text-[0.84rem] text-ink-2">
              <AlertTriangle size={15} className="text-brand" /> <span className="flex-1">All uploads are encrypted and automatically mirrored to the State Veterinary &amp; Drug Control cloud ledger.</span>
              <button onClick={() => setDoc({order: o, check: {type: 'Compliance Guidelines', law: 'FarmX SOP W3.16', rule: 'Guidelines', detail: 'Prescription, licence, permit and COA checks are mandatory for Schedule H1 and Schedule 1 products.', status: 'Verified', doc: 'Guidelines'}})} className="font-semibold text-[#b23a0b]">
                Compliance Guidelines (PDF)
              </button>
            </p>
          </Box>

          <Box className="p-5">
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex-1">
                <p className="text-[1.05rem] font-semibold">Attached Inspection Evidence</p>
                <p className="text-[0.86rem] text-ink-2">Physical doc captures submitted by driver/purchaser at registration gate.</p>
              </div>
              <button onClick={() => fileRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.86rem] font-semibold">
                <Upload size={15} /> Scan Extra Slip
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['RX SCAN', 'Doctor Prescription', 'Verified by OCR • 99% match', 'TS-VET-889104.pdf', 0],
                  ['FORM 20B/21B', 'Wholesale Drug Licence', 'Direct API sync clearance', 'Govt-Portal-Valid', 1],
                ] as const
              ).map(([badge, title, sub, file, i]) => (
                <button key={title} onClick={() => setDoc({order: o, check: o.checks[i]!})} className="overflow-hidden rounded-xl border border-line text-left">
                  <div className="relative h-32 bg-[repeating-linear-gradient(0deg,var(--surface-2),var(--surface-2)_9px,var(--line)_10px)] p-3">
                    <span className="rounded bg-[#1f2937] px-1.5 py-0.5 text-[0.66rem] font-bold text-white">{badge}</span>
                    <span className="absolute right-2 bottom-2 rounded bg-surface px-1.5 text-[0.7rem] font-semibold shadow-card">{file}</span>
                  </div>
                  <div className="p-3">
                    <b className="block">{title}</b>
                    <span className="text-[0.8rem] text-ink-2">{sub}</span>
                  </div>
                </button>
              ))}
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-line-strong bg-surface-2 p-4 text-center">
                <span className="grid size-10 place-items-center rounded-full bg-orange-soft text-brand">
                  <FileText size={18} />
                </span>
                <b className="mt-2">Upload Farmer Declaration Form</b>
                <span className="text-[0.8rem] text-ink-2">End-User Agrochemical Permit required for Schedule 1 release</span>
                <Button size="sm" className="mt-3" onClick={() => fileRef.current?.click()}>
                  Browse or Drag File
                </Button>
              </div>
            </div>
            <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={e => (upload(e.target.files?.[0]), (e.target.value = ''))} />
          </Box>
        </div>

        <div className="space-y-5">
          <Box className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-[0.82rem] font-semibold tracking-wider text-ink-2 uppercase">Assigned inspector</p>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-soft px-2.5 py-1 text-[0.8rem] font-semibold">
                <span className="size-2 rounded-full bg-red" /> On Duty
              </span>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-12 place-items-center rounded-full bg-green-soft text-green">
                <UserRoundCheck size={22} />
              </span>
              <span>
                <b className="block">{d.inspector.name}</b>
                <span className="block text-[0.84rem] text-ink-2">{d.inspector.title}</span>
                <span className="text-[0.82rem] font-semibold text-[#b23a0b]">{d.inspector.reg}</span>
              </span>
            </div>
            <p className="mt-4 flex justify-between text-[0.86rem] font-semibold">
              Regulatory Verification Notes <span className="font-normal text-ink-2">Timestamped in Audit Log</span>
            </p>
            <p className="mt-2 rounded-xl bg-surface-2 p-3 text-[0.88rem]">{o.note || d.inspector.notes}</p>
            <div className="mt-4 rounded-xl bg-surface-2 p-3">
              <label className="flex items-center justify-between gap-3">
                <span className="font-semibold">Regulatory Exemption Waiver</span>
                <button role="switch" aria-checked={waiver} onClick={() => setWaiver(v => !v)} disabled={o.status !== 'Pending'} className={cn('relative h-6 w-11 rounded-full transition', waiver ? 'bg-brand' : 'bg-line-strong')}>
                  <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', waiver ? 'left-[22px]' : 'left-0.5')} />
                </button>
              </label>
              <p className="mt-1 text-[0.82rem] text-ink-2">Enable only with signed Form 19 authorisation from State Drug Controller. Requires two-factor OTP.</p>
              <input value={waiverCode} disabled={!waiver} onChange={e => setWaiverCode(e.target.value.toUpperCase())} placeholder="Enter Mandatory Waiver Authorization (F19-xxxx)" className="mt-2 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.84rem] outline-none disabled:opacity-50" />
            </div>
            <Button size="lg" className="mt-4 w-full" disabled={!canApprove} onClick={approve}>
              <CheckCircle2 size={17} /> Approve &amp; Release to FEFO
            </Button>
            {!canApprove && o.status === 'Pending' ? <p className="mt-1.5 text-center text-[0.78rem] text-ink-3">{blocked ? 'A check is rejected — re-check or quarantine.' : 'Clear every check, or use a valid Form 19 waiver.'}</p> : null}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button disabled={o.status !== 'Pending'} onClick={() => setConfirm('hold')} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-soft font-semibold disabled:opacity-50">
                <Pause size={15} /> Hold for Docs
              </button>
              <button disabled={o.status !== 'Pending'} onClick={() => setConfirm('reject')} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-red-soft font-semibold text-red disabled:opacity-50">
                <Ban size={15} /> Reject &amp; Quarantine
              </button>
            </div>
            {o.status !== 'Pending' ? (
              <button onClick={() => (setOrder({status: 'Pending', tag: 'ACTIVE CHECK'}), setTab('Pending'), toast.info('Moved back to pending'))} className="mt-3 w-full text-[0.84rem] font-semibold text-brand">
                Re-open verification
              </button>
            ) : null}
          </Box>
          <Box className="p-5">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Restricted SKU Ledger</p>
              <span className="rounded-lg bg-blue-soft px-2 py-1 text-[0.82rem] font-bold">CW01 Vault</span>
            </div>
            <ul className="mt-3 space-y-2">
              {d.ledger.map(l => {
                const ok = l.state === 'Rx Cleared' || done === o.checks.length;
                return (
                  <li key={l.name} className={cn('rounded-xl p-3', ok ? 'bg-surface-2' : 'bg-red-soft/50')}>
                    <p className="flex justify-between gap-2 font-semibold">
                      <span className={ok ? '' : 'text-[#b23a0b]'}>{l.name}</span> <span className="text-[0.76rem]">{l.qty}</span>
                    </p>
                    <p className="flex justify-between text-[0.76rem] text-ink-2">
                      {l.lot} <span className={cn('font-semibold', ok ? 'text-blue' : 'text-red')}>{ok ? '✓ Rx Cleared' : '⊖ Permit Req'}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
            <a href="https://cdsco.gov.in" target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-2 rounded-xl bg-blue-soft p-3">
              <Landmark size={18} />
              <span>
                <b className="block">Drug Inspectorate Portal</b>
                <span className="text-[0.82rem] text-ink-2">Telangana State Auto-EDI linked</span>
              </span>
            </a>
          </Box>
        </div>
      </div>

      <Modal open={!!doc} onClose={() => setDoc(null)} label="Document" className="max-w-md p-6">
        {doc ? (
          <>
            <p className="flex items-center gap-2 text-[1.1rem] font-semibold">
              {doc.check.type === 'Certificate of Analysis (COA)' ? <FlaskConical size={18} /> : <BookOpen size={18} />} {doc.check.type}
            </p>
            <p className="text-[0.84rem] text-ink-2">
              {doc.order.id} · {doc.check.law}
            </p>
            <div className="mt-4 space-y-2 rounded-xl border border-line bg-surface-2 p-5">
              <b>{doc.check.rule}</b>
              <p className="text-[0.86rem] text-ink-2">{doc.check.detail}</p>
              {[88, 72, 94, 60].map((w, i) => (
                <div key={i} className="h-2 rounded bg-line-strong" style={{width: `${w}%`}} />
              ))}
            </div>
            <Button className="mt-5 w-full" onClick={() => setDoc(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
      <Modal open={!!confirm} onClose={() => setConfirm('')} label="Confirm" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">{confirm === 'reject' ? `Reject & quarantine ${o.id}?` : `Hold ${o.id} for documents?`}</p>
        <p className="mt-2 text-[0.9rem] text-ink-2">{confirm === 'reject' ? 'Restricted items are moved to the quarantine cage and the customer is notified.' : 'The order stays out of FEFO picking; the farm gets a WhatsApp request for missing documents.'}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setConfirm('')}>
            Cancel
          </Button>
          <Button
            variant={confirm === 'reject' ? 'danger' : 'primary'}
            onClick={() => {
              if (confirm === 'reject') {
                setOrder({status: 'Rejected', tag: 'FLAGGED', note: 'Rejected at compliance gate — restricted items quarantined'});
                toast.success('Rejected & quarantined', o.id);
                pickNext();
              } else {
                setOrder({note: `On hold for documents since ${new Date().toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})} — WhatsApp request sent`});
                toast.info('Held for documents', o.id);
              }
              setConfirm('');
            }}>
            {confirm === 'reject' ? 'Reject' : 'Hold'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
