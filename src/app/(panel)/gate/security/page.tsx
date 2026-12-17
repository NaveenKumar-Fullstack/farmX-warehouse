'use client';
import {useEffect, useState} from 'react';
import {Download, Plus, Search} from 'lucide-react';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {GateHeader, GateTabs, Panel, StatTile, downloadCsv} from '@/components/inbound/InboundParts';
import {ApiErrorState, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Badge, PillTabs} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {
  OUTWARD_STATUSES,
  VISITOR_STATUSES,
  gateYardRepository as repo,
  type CheckSubject,
  type CheckValue,
  type OutwardMaterial,
  type OutwardStatus,
  type SecurityCheck,
  type Visitor,
  type VisitorStatus,
} from '@/repositories/gate-yard.repository';
import {toast, useScope} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

type Can = ReturnType<typeof useCan>;
type Tab = 'visitors' | 'outward' | 'checks';
const TABS = [
  {id: 'visitors', label: 'Visitors'},
  {id: 'outward', label: 'Outward materials'},
  {id: 'checks', label: 'Security checks'},
] as const;
const VISITOR_TONE: Record<VisitorStatus, StatusTone> = {PENDING: 'amber', ON_SITE: 'green', CHECKED_OUT: 'grey', DENIED: 'red'};
const OUTWARD_TONE: Record<OutwardStatus, StatusTone> = {PENDING_AUTH: 'amber', AUTHORIZED: 'blue', EXITED: 'grey', REJECTED: 'red'};
const CHECK_TONE: Record<SecurityCheck['status'], StatusTone> = {PENDING: 'red', RESOLVED: 'blue', VERIFIED: 'green'};
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replaceAll('_', ' ');
const time = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');
const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : String(v));
const ctl = 'h-10 rounded-xl bg-blue-soft/70 px-3 text-[0.88rem] outline-none';
const rowBtn = 'inline-flex h-8 items-center rounded-md border border-line bg-surface px-2.5 text-[0.78rem] font-semibold shadow-card hover:border-brand hover:text-brand disabled:opacity-50';
const th = 'px-4 py-3';
const td = 'px-4 py-3';

/** Gate security log W5.13: visitors, outward material passes and security checks. */
export default function SecurityLogPage() {
  const can = useCan();
  const scope = useScope(s => s.warehouse);
  const wid = scope && scope !== 'all' ? scope : undefined;
  const [tab, setTab] = useState<Tab>('visitors');
  const summary = useLoad(async sig => (wid ? repo.securitySummary(wid, {signal: sig}) : null), [wid]);
  const s = summary.data;
  return (
    <div className="space-y-5">
      <GateHeader code="W5.13" title="Security log" subtitle="Visitors, outward material passes and security checks recorded at the gate." />
      <GateTabs />
      {!wid ? (
        <EmptyState title="Select a warehouse" body="The security log is kept per warehouse. Choose one in the top bar." />
      ) : (
        <>
          {summary.status === 'error' && !s ? (
            <ApiErrorState error={summary.error} onRetry={summary.retry} />
          ) : !s ? (
            <PageSkeleton />
          ) : (
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile label="Visitors today" value={s.visitorsToday.value} hint={s.visitorsToday.caption} />
              <StatTile label="On site" value={s.onSite.value} hint={s.onSite.caption} />
              <StatTile label="Outward material" value={s.outwardMaterial.value} hint={s.outwardMaterial.caption} />
              <StatTile label="Security holds" value={s.securityHolds.value} hint={s.securityHolds.caption} />
            </div>
          )}
          <Panel className="rise">
            <div className="mb-4">
              <PillTabs tabs={TABS} value={tab} onChange={setTab} />
            </div>
            {tab === 'visitors' ? <VisitorsTab wid={wid} can={can} onChanged={summary.retry} /> : tab === 'outward' ? <OutwardTab wid={wid} can={can} onChanged={summary.retry} /> : <ChecksTab wid={wid} can={can} onChanged={summary.retry} />}
          </Panel>
        </>
      )}
    </div>
  );
}

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

function ExportBtn({onClick}: {onClick: () => void}) {
  return (
    <button onClick={onClick} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold">
      <Download size={16} /> Export
    </button>
  );
}
function AddBtn({children, onClick}: {children: string; onClick: () => void}) {
  return (
    <button onClick={onClick} className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand px-4 text-[0.88rem] font-semibold text-white hover:brightness-105">
      <Plus size={16} /> {children}
    </button>
  );
}

type TabProps = {wid: string; can: Can; onChanged: () => void};
type CheckTarget = {subjectType: CheckSubject; subjectId: string; ref: string};

// ── visitors ──
function VisitorsTab({wid, can, onChanged}: TabProps) {
  const [term, setTerm] = useState('');
  const qd = useDebounced(term.trim());
  const [status, setStatus] = useState<VisitorStatus | ''>('');
  const [date, setDate] = useState('');
  const list = useKeyset<Visitor>((cursor, signal) => repo.visitors({warehouseId: wid, status: status || undefined, date: date || undefined, q: qd || undefined, cursor}, {signal}), [wid, status, date, qd]);
  const w = useWrite();
  const [adding, setAdding] = useState(false);
  const [viewId, setViewId] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckTarget | null>(null);
  const reload = () => (list.reload(), onChanged());
  const move = (v: Visitor, kind: 'in' | 'out' | 'deny') =>
    w
      .run(key => (kind === 'in' ? repo.checkInVisitor(v.id, key) : kind === 'out' ? repo.checkOutVisitor(v.id, key) : repo.denyVisitor(v.id, key)), {success: kind === 'in' ? 'Visitor checked in' : kind === 'out' ? 'Visitor checked out' : 'Entry denied', reload})
      .then(r => r && reload());
  const sec = can('gate.security');
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex h-10 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-xl bg-blue-soft/70 px-3 sm:max-w-sm">
          <Search size={16} className="text-ink-2" />
          <input value={term} onChange={e => setTerm(e.target.value)} placeholder="Search name, company or visitor no…" aria-label="Search visitors" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
        </label>
        <select value={status} onChange={e => setStatus(e.target.value as VisitorStatus | '')} aria-label="Status" className={ctl}>
          <option value="">All status</option>
          {VISITOR_STATUSES.map(x => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Date" className={ctl} />
        <span className="flex-1" />
        <ExportBtn
          onClick={() => (
            downloadCsv('farmx-visitors.csv', ['Visitor no', 'Name', 'Company', 'Mobile', 'Purpose', 'Host', 'Status', 'Entry', 'Exit'], list.items.map(v => [v.visitorNo, v.name, dash(v.company), dash(v.mobile), v.purpose, dash(v.host), v.statusLabel, time(v.entryAt), time(v.exitAt)])),
            toast.success('Export ready', `${list.items.length} rows`)
          )}
        />
        {sec ? <AddBtn onClick={() => setAdding(true)}>Record visitor</AddBtn> : null}
      </div>
      {list.status === 'error' && !list.items.length ? (
        <ApiErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data && list.status === 'loading' ? (
        <PageSkeleton />
      ) : list.items.length ? (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.76rem] font-semibold text-ink-2 uppercase">
              <tr>
                <th className={th}>Visitor</th>
                <th className={th}>Mobile</th>
                <th className={th}>Purpose / Host</th>
                <th className={th}>Status</th>
                <th className={th}>Entry</th>
                <th className={th}>Exit</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.items.map(v => (
                <tr key={v.id}>
                  <td className={td}>
                    <p className="font-semibold">{v.name}</p>
                    <p className="text-[0.78rem] text-ink-3">
                      {v.visitorNo}
                      {v.company ? ` · ${v.company}` : ''}
                    </p>
                  </td>
                  <td className={cn(td, 'font-mono text-[0.84rem]')}>{dash(v.mobile)}</td>
                  <td className={td}>
                    <p>{v.purpose}</p>
                    <p className="text-[0.78rem] text-ink-3">{dash(v.host)}</p>
                  </td>
                  <td className={td}>
                    <Badge tone={VISITOR_TONE[v.status]}>{v.statusLabel}</Badge>
                  </td>
                  <td className={td}>{time(v.entryAt)}</td>
                  <td className={td}>{time(v.exitAt)}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1.5">
                      {sec && v.status === 'PENDING' ? (
                        <>
                          <button disabled={w.busy} onClick={() => move(v, 'in')} className={rowBtn}>
                            Check in
                          </button>
                          <button disabled={w.busy} onClick={() => move(v, 'deny')} className={cn(rowBtn, 'text-red')}>
                            Deny
                          </button>
                          <button onClick={() => setCheck({subjectType: 'VISITOR', subjectId: v.id, ref: v.visitorNo})} className={rowBtn}>
                            Check
                          </button>
                        </>
                      ) : null}
                      {sec && v.status === 'ON_SITE' ? (
                        <button disabled={w.busy} onClick={() => move(v, 'out')} className={rowBtn}>
                          Check out
                        </button>
                      ) : null}
                      <button onClick={() => setViewId(v.id)} className={rowBtn}>
                        View
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No visitors match" body="Change the filters or record a visitor." />
      )}
      <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      {adding ? <VisitorModal wid={wid} onClose={() => setAdding(false)} onDone={() => (setAdding(false), reload())} /> : null}
      {viewId ? <VisitorDetail id={viewId} onClose={() => setViewId(null)} /> : null}
      {check ? <CheckModal wid={wid} target={check} onClose={() => setCheck(null)} onDone={() => (setCheck(null), reload())} /> : null}
    </>
  );
}

function VisitorModal({wid, onClose, onDone}: {wid: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({name: '', mobile: '', company: '', purpose: '', hostLabel: '', checkIn: false});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF(x => ({...x, [k]: k === 'checkIn' ? e.target.checked : e.target.value}));
  const go = () =>
    w.run(key => repo.createVisitor({warehouseId: wid, name: f.name.trim(), mobile: f.mobile.trim() || null, company: f.company.trim() || null, purpose: f.purpose.trim(), hostLabel: f.hostLabel.trim() || null, checkIn: f.checkIn}, key), {success: 'Visitor recorded'}).then(r => r && onDone());
  const err = (k: string) => w.fieldErrors[`body.${k}`] ?? w.fieldErrors[k];
  return (
    <FieldModal open title="Record visitor entry" sub="Visitor or contractor at the gate." primary="Save visitor" onPrimary={go} onClose={onClose} busy={w.busy} disabled={f.name.trim().length < 2 || f.purpose.trim().length < 2} error={Object.values(w.fieldErrors)[0]}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Name" required>
          <input value={f.name} onChange={set('name')} className={cn(fieldCls, err('name') && 'border-red')} />
        </FlowField>
        <FlowField label="Mobile">
          <input value={f.mobile} onChange={set('mobile')} inputMode="tel" placeholder="10-digit mobile" className={cn(fieldCls, err('mobile') && 'border-red')} />
        </FlowField>
        <FlowField label="Company">
          <input value={f.company} onChange={set('company')} className={fieldCls} />
        </FlowField>
        <FlowField label="Purpose" required>
          <input value={f.purpose} onChange={set('purpose')} className={cn(fieldCls, err('purpose') && 'border-red')} />
        </FlowField>
        <FlowField label="Host (person / department)">
          <input value={f.hostLabel} onChange={set('hostLabel')} className={fieldCls} />
        </FlowField>
      </div>
      <label className="flex items-center gap-2 text-[0.92rem]">
        <input type="checkbox" checked={f.checkIn} onChange={set('checkIn')} /> Check the visitor in now
      </label>
    </FieldModal>
  );
}

function VisitorDetail({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => repo.visitor(id, {signal: sig}), [id]);
  const v = res.data;
  return (
    <Modal open onClose={onClose} label="Visitor" className="max-w-[560px]">
      <div className="p-5 sm:p-6">
        {res.status === 'error' ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !v ? (
          <PageSkeleton />
        ) : (
          <>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[1.3rem] font-semibold">{v.name}</h2>
                <p className="text-[0.86rem] text-ink-2">{v.visitorNo}</p>
              </div>
              <Badge tone={VISITOR_TONE[v.status]}>{v.statusLabel}</Badge>
            </div>
            <dl className="mt-4 divide-y divide-line text-[0.9rem]">
              {(
                [
                  ['Mobile', dash(v.mobile)],
                  ['Company', dash(v.company)],
                  ['Purpose', v.purpose],
                  ['Host', dash(v.host)],
                  ['Recorded', time(v.createdAt)],
                  ['Entry', time(v.entryAt)],
                  ['Exit', time(v.exitAt)],
                ] as const
              ).map(([k, val]) => (
                <div key={k} className="flex justify-between gap-3 py-2">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{val}</dd>
                </div>
              ))}
            </dl>
            {v.anonymized ? <p className="mt-3 text-[0.82rem] text-ink-3">Personal details were anonymised by the retention policy.</p> : null}
          </>
        )}
        <div className="mt-5 flex justify-end">
          <button onClick={onClose} className="h-10 rounded-lg bg-surface-2 px-5 font-semibold hover:bg-muted">
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── outward materials ──
function OutwardTab({wid, can, onChanged}: TabProps) {
  const [status, setStatus] = useState<OutwardStatus | ''>('');
  const [date, setDate] = useState('');
  const list = useKeyset<OutwardMaterial>((cursor, signal) => repo.outward({warehouseId: wid, status: status || undefined, date: date || undefined, cursor}, {signal}), [wid, status, date]);
  const [adding, setAdding] = useState(false);
  const [act, setAct] = useState<{row: OutwardMaterial; kind: 'authorize' | 'reject' | 'exit'} | null>(null);
  const [check, setCheck] = useState<CheckTarget | null>(null);
  const reload = () => (list.reload(), onChanged());
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select value={status} onChange={e => setStatus(e.target.value as OutwardStatus | '')} aria-label="Status" className={ctl}>
          <option value="">All status</option>
          {OUTWARD_STATUSES.map(x => (
            <option key={x} value={x}>
              {label(x)}
            </option>
          ))}
        </select>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Date" className={ctl} />
        <span className="flex-1" />
        <ExportBtn
          onClick={() => (
            downloadCsv('farmx-outward-materials.csv', ['OM no', 'Material', 'Quantity', 'Vehicle', 'Receiver', 'Status', 'Recorded', 'Exited'], list.items.map(o => [o.omNo, o.material, o.quantityLabel, dash(o.vehicleDisplay), dash(o.receiver), o.statusLabel, time(o.createdAt), time(o.exitedAt)])),
            toast.success('Export ready', `${list.items.length} rows`)
          )}
        />
        {can('gate.security') ? <AddBtn onClick={() => setAdding(true)}>Record outward material</AddBtn> : null}
      </div>
      {list.status === 'error' && !list.items.length ? (
        <ApiErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data && list.status === 'loading' ? (
        <PageSkeleton />
      ) : list.items.length ? (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.76rem] font-semibold text-ink-2 uppercase">
              <tr>
                <th className={th}>OM pass</th>
                <th className={th}>Quantity</th>
                <th className={th}>Vehicle</th>
                <th className={th}>Receiver</th>
                <th className={th}>Status</th>
                <th className={th}>Recorded</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.items.map(o => (
                <tr key={o.id}>
                  <td className={td}>
                    <p className="font-semibold">{o.material}</p>
                    <p className="text-[0.78rem] text-ink-3">{o.omNo}</p>
                  </td>
                  <td className={td}>{o.quantityLabel}</td>
                  <td className={cn(td, 'font-mono text-[0.84rem]')}>{dash(o.vehicleDisplay)}</td>
                  <td className={td}>{dash(o.receiver)}</td>
                  <td className={td}>
                    <Badge tone={OUTWARD_TONE[o.status]}>{o.statusLabel}</Badge>
                  </td>
                  <td className={td}>
                    {time(o.createdAt)}
                    {o.remarks ? <p className="text-[0.78rem] text-ink-3">{o.remarks}</p> : null}
                  </td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-1.5">
                      {o.status === 'PENDING_AUTH' && can('gate.approve') ? (
                        <>
                          <button onClick={() => setAct({row: o, kind: 'authorize'})} className={rowBtn}>
                            Authorize
                          </button>
                          <button onClick={() => setAct({row: o, kind: 'reject'})} className={cn(rowBtn, 'text-red')}>
                            Reject
                          </button>
                        </>
                      ) : null}
                      {o.status === 'AUTHORIZED' && can('gate.security') ? (
                        <button onClick={() => setAct({row: o, kind: 'exit'})} className={rowBtn}>
                          Mark exited
                        </button>
                      ) : null}
                      {(o.status === 'PENDING_AUTH' || o.status === 'AUTHORIZED') && can('gate.security') ? (
                        <button onClick={() => setCheck({subjectType: 'OUTWARD', subjectId: o.id, ref: o.omNo})} className={rowBtn}>
                          Check
                        </button>
                      ) : null}
                      {o.status === 'EXITED' || o.status === 'REJECTED' ? <span className="text-[0.8rem] text-ink-3">{o.status === 'EXITED' ? `Exited ${time(o.exitedAt)}` : '—'}</span> : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No outward material passes" body="Change the filters or record outward material." />
      )}
      <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      {adding ? <OutwardModal wid={wid} onClose={() => setAdding(false)} onDone={() => (setAdding(false), reload())} /> : null}
      {act ? <NoteModal act={act} onClose={() => setAct(null)} onDone={() => (setAct(null), reload())} /> : null}
      {check ? <CheckModal wid={wid} target={check} onClose={() => setCheck(null)} onDone={() => (setCheck(null), reload())} /> : null}
    </>
  );
}

function OutwardModal({wid, onClose, onDone}: {wid: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [f, setF] = useState({material: '', qty: '', unit: '', vehicleRegNo: '', receiver: '', remarks: ''});
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF(x => ({...x, [k]: e.target.value}));
  const qty = Number(f.qty);
  const go = () =>
    w
      .run(key => repo.createOutward({warehouseId: wid, material: f.material.trim(), qty, unit: f.unit.trim(), vehicleRegNo: f.vehicleRegNo.trim() || null, receiver: f.receiver.trim() || null, remarks: f.remarks.trim() || null}, key), {success: 'Outward material recorded — waiting for authorization'})
      .then(r => r && onDone());
  return (
    <FieldModal open title="Record outward material" sub="Creates an OM pass. Another person with approval rights must authorize it before it leaves." primary="Save OM pass" onPrimary={go} onClose={onClose} busy={w.busy} disabled={f.material.trim().length < 2 || !(qty > 0) || !f.unit.trim()} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Material" required>
        <input value={f.material} onChange={set('material')} className={fieldCls} />
      </FlowField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Quantity" required>
          <input type="number" min={0} step="0.01" value={f.qty} onChange={set('qty')} className={fieldCls} />
        </FlowField>
        <FlowField label="Unit" required>
          <input value={f.unit} onChange={set('unit')} placeholder="kg, bags, nos…" className={fieldCls} />
        </FlowField>
        <FlowField label="Vehicle number">
          <input value={f.vehicleRegNo} onChange={set('vehicleRegNo')} placeholder="AP 37 BC 2210" className={fieldCls} />
        </FlowField>
        <FlowField label="Receiver">
          <input value={f.receiver} onChange={set('receiver')} className={fieldCls} />
        </FlowField>
      </div>
      <FlowField label="Remarks">
        <textarea value={f.remarks} onChange={set('remarks')} rows={2} className={cn(fieldCls, 'py-2')} />
      </FlowField>
    </FieldModal>
  );
}

function NoteModal({act, onClose, onDone}: {act: {row: OutwardMaterial; kind: 'authorize' | 'reject' | 'exit'}; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [note, setNote] = useState('');
  const {row, kind} = act;
  const n = note.trim() || null;
  const go = () =>
    w
      .run(key => (kind === 'authorize' ? repo.authorizeOutward(row.id, n, key) : kind === 'reject' ? repo.rejectOutward(row.id, n, key) : repo.exitOutward(row.id, n, key)), {success: kind === 'authorize' ? 'Outward material authorized' : kind === 'reject' ? 'Outward material rejected' : 'Material marked as exited'})
      .then(r => r && onDone());
  const title = kind === 'authorize' ? 'Authorize outward material' : kind === 'reject' ? 'Reject outward material' : 'Material leaves the gate';
  return (
    <FieldModal open tone={kind === 'reject' ? 'red' : 'brand'} title={title} sub={`${row.omNo} · ${row.material} · ${row.quantityLabel}`} primary={kind === 'authorize' ? 'Authorize' : kind === 'reject' ? 'Reject' : 'Mark exited'} onPrimary={go} onClose={onClose} busy={w.busy} error={Object.values(w.fieldErrors)[0]}>
      {kind !== 'exit' ? <p className="text-[0.88rem] text-ink-2">The person who recorded this pass cannot authorize or reject it.</p> : null}
      <FlowField label="Note">
        <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={500} className={cn(fieldCls, 'py-2')} />
      </FlowField>
    </FieldModal>
  );
}

// ── security checks ──
function ChecksTab({wid, can, onChanged}: TabProps) {
  const [result, setResult] = useState<'CLEAR' | 'HOLD' | ''>('');
  const [open, setOpen] = useState(false);
  const list = useKeyset<SecurityCheck>((cursor, signal) => repo.checks({warehouseId: wid, result: result || undefined, open: open || undefined, cursor}, {signal}), [wid, result, open]);
  const [resolving, setResolving] = useState<SecurityCheck | null>(null);
  const reload = () => (list.reload(), onChanged());
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select value={result} onChange={e => setResult(e.target.value as 'CLEAR' | 'HOLD' | '')} aria-label="Result" className={ctl}>
          <option value="">All results</option>
          <option value="CLEAR">Clear</option>
          <option value="HOLD">Hold</option>
        </select>
        <label className="flex items-center gap-2 text-[0.88rem]">
          <input type="checkbox" checked={open} onChange={e => setOpen(e.target.checked)} /> Open holds only
        </label>
        <span className="flex-1 text-[0.82rem] text-ink-3">Start a check from a visitor or outward-material row.</span>
        <ExportBtn
          onClick={() => (
            downloadCsv('farmx-security-checks.csv', ['Subject', 'Type', 'Summary', 'Source', 'Result', 'Status', 'Recorded', 'Resolution'], list.items.map(c => [c.title, c.subjectType, c.summary, c.source, c.result, c.statusLabel, time(c.createdAt), dash(c.resolutionNote)])),
            toast.success('Export ready', `${list.items.length} rows`)
          )}
        />
      </div>
      {list.status === 'error' && !list.items.length ? (
        <ApiErrorState error={list.error} onRetry={list.reload} />
      ) : !list.data && list.status === 'loading' ? (
        <PageSkeleton />
      ) : list.items.length ? (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.76rem] font-semibold text-ink-2 uppercase">
              <tr>
                <th className={th}>Subject</th>
                <th className={th}>Checks</th>
                <th className={th}>Source</th>
                <th className={th}>Status</th>
                <th className={th}>Recorded</th>
                <th className={th}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.items.map(c => (
                <tr key={c.id}>
                  <td className={td}>
                    <p className="font-semibold">{c.title}</p>
                    <p className="text-[0.78rem] text-ink-3">{label(c.subjectType)}</p>
                  </td>
                  <td className={td}>
                    <p>{c.summary || '—'}</p>
                    {c.remarks && c.summary !== c.remarks ? <p className="text-[0.78rem] text-ink-3">{c.remarks}</p> : null}
                  </td>
                  <td className={td}>{label(c.source)}</td>
                  <td className={td}>
                    <Badge tone={CHECK_TONE[c.status]}>{c.statusLabel}</Badge>
                    {c.resolutionNote ? <p className="mt-1 text-[0.78rem] text-ink-3">{c.resolutionNote}</p> : null}
                  </td>
                  <td className={td}>{time(c.createdAt)}</td>
                  <td className={td}>
                    {c.status === 'PENDING' && can('gate.approve') ? (
                      <button onClick={() => setResolving(c)} className={rowBtn}>
                        Resolve
                      </button>
                    ) : (
                      <span className="text-[0.8rem] text-ink-3">{c.resolvedAt ? `Resolved ${time(c.resolvedAt)}` : '—'}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No security checks" body="Checks recorded at the gate appear here." />
      )}
      <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      {resolving ? <ResolveModal check={resolving} onClose={() => setResolving(null)} onDone={() => (setResolving(null), reload())} /> : null}
    </>
  );
}

const CHECK_FIELDS = [
  ['identityCheck', 'Identity'],
  ['plateCheck', 'Vehicle plate'],
  ['outwardCheck', 'Outward authorization'],
] as const;

function CheckModal({wid, target, onClose, onDone}: {wid: string; target: CheckTarget; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [v, setV] = useState<Record<(typeof CHECK_FIELDS)[number][0], CheckValue>>({identityCheck: 'NA', plateCheck: 'NA', outwardCheck: 'NA'});
  const [remarks, setRemarks] = useState('');
  const fail = Object.values(v).includes('FAIL');
  const go = () =>
    w
      .run(key => repo.createCheck({warehouseId: wid, subjectType: target.subjectType, subjectId: target.subjectId, ...v, remarks: remarks.trim() || null}, key), {success: fail ? 'Security hold raised' : 'Security check saved'})
      .then(r => r && onDone());
  return (
    <FieldModal open title="Security check" sub={`${label(target.subjectType)} ${target.ref} · any fail puts it on hold`} primary="Save check" onPrimary={go} onClose={onClose} busy={w.busy} disabled={fail && remarks.trim().length < 5} error={Object.values(w.fieldErrors)[0]}>
      {CHECK_FIELDS.map(([k, name]) => (
        <FlowField key={k} label={name}>
          <div className="flex gap-2">
            {(['PASS', 'FAIL', 'NA'] as const).map(x => (
              <button key={x} onClick={() => setV(s => ({...s, [k]: x}))} className={cn('h-10 flex-1 rounded-lg border font-semibold', v[k] === x ? (x === 'FAIL' ? 'border-red bg-red-soft text-red' : x === 'PASS' ? 'border-green bg-green-soft text-green' : 'border-brand bg-orange-soft/40') : 'border-line')}>
                {x === 'NA' ? 'N/A' : label(x)}
              </button>
            ))}
          </div>
        </FlowField>
      ))}
      <FlowField label="Remarks" required={fail}>
        <textarea value={remarks} onChange={e => setRemarks(e.target.value)} rows={3} placeholder={fail ? 'Describe the discrepancy (at least 5 characters)' : ''} className={cn(fieldCls, 'py-2')} />
      </FlowField>
    </FieldModal>
  );
}

function ResolveModal({check, onClose, onDone}: {check: SecurityCheck; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [note, setNote] = useState('');
  const [deny, setDeny] = useState(false);
  const go = () => w.run(key => repo.resolveCheck(check.id, {note: note.trim(), deny}, key), {success: deny ? 'Hold resolved — denied' : 'Hold resolved'}).then(r => r && onDone());
  return (
    <FieldModal open tone={deny ? 'red' : 'brand'} title="Resolve security hold" sub={`${check.title} · ${check.summary || label(check.subjectType)}`} primary="Resolve" onPrimary={go} onClose={onClose} busy={w.busy} disabled={note.trim().length < 5} error={Object.values(w.fieldErrors)[0]}>
      <FlowField label="Resolution note" required>
        <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder="At least 5 characters" className={cn(fieldCls, 'py-2')} />
      </FlowField>
      {check.subjectType !== 'ENTRY' ? (
        <label className="flex items-center gap-2 text-[0.92rem]">
          <input type="checkbox" checked={deny} onChange={e => setDeny(e.target.checked)} /> Deny ({check.subjectType === 'VISITOR' ? 'the visitor is turned away' : 'the material pass is rejected'})
        </label>
      ) : null}
    </FieldModal>
  );
}
