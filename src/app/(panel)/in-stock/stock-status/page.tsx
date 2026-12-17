'use client';
import {Fragment, useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {OutlineBtn, Panel, StockHeader, StockTabs, SubTabs} from '@/components/stock/StockShell';
import {Button} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {lifecycleRepository as L, type Proposal} from '@/repositories/ledger.repository';
import {STOCK_STATUSES, type StockStatus} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

type Tab = 'overview' | 'transitions' | 'history';
const P_CLS: Record<Proposal['status'], string> = {PENDING: 'bg-amber-soft text-amber', APPROVED: 'bg-green-soft text-green', REJECTED: 'bg-red-soft text-red'};

/** W4.11 Stock Status Lifecycle: journey, allowed transitions and rule-change proposals. Approve / reject is Admin & Governance only. */
export default function StockStatusPage() {
  const can = useCan();
  const [tab, setTab] = useState<Tab>('overview');
  const [propose, setPropose] = useState(false);
  const [status, setStatus] = useState<Proposal['status'] | ''>('');
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [tick, setTick] = useState(0);
  const life = useLoad(sig => L.overview({signal: sig}), []);
  const trans = useLoad(sig => L.transitions({signal: sig}), [tick]);
  const props = useLoad(
    async sig => {
      if (tab !== 'history') return null;
      const all: Proposal[] = [];
      let next: string | undefined;
      for (const c of cursors) {
        const p = await L.proposals(status || undefined, c, {signal: sig});
        all.push(...p.items);
        next = p.meta.nextCursor ?? undefined;
      }
      return {items: all, next};
    },
    [tab, status, cursors, tick],
  );

  return (
    <div className="rise space-y-5">
      <StockHeader
        crumb="Stock Status Lifecycle"
        title="Stock Status Lifecycle"
        badge="W4.11"
        subtitle="View and manage permitted stock status transitions."
        action={
          <div className="flex gap-2">
            {can('warehouse.configure') ? <Button onClick={() => setPropose(true)}>Propose rule change</Button> : null}
            <OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>
          </div>
        }
      />
      <StockTabs />
      <SubTabs
        tabs={[
          {id: 'overview', label: 'Lifecycle overview'},
          {id: 'transitions', label: 'Allowed transitions'},
          {id: 'history', label: 'Change history'},
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'overview' ? (
        <Panel title="Stock journey" className="rise">
          <div className="px-5 pb-6">
            <Block s={life} h="h-40">
              {l => (
                <>
                  <div className="thin-scroll flex items-center gap-2 overflow-x-auto pb-2">
                    {l.journey.map((s, i) => (
                      <Fragment key={s}>
                        <span className="shrink-0 rounded-xl border border-line bg-surface-2 px-3.5 py-2 text-[0.88rem] font-semibold">{label(s)}</span>
                        {i < l.journey.length - 1 ? <ArrowRight size={16} className="shrink-0 text-ink-3" /> : null}
                      </Fragment>
                    ))}
                  </div>
                  <p className="mt-4 mb-2 text-[0.86rem] font-semibold">Side states</p>
                  <div className="flex flex-wrap gap-2">
                    {l.sideStates.map(s => (
                      <span key={s} className="rounded-lg bg-red-soft px-2.5 py-1 text-[0.82rem] font-semibold text-red">
                        {label(s)}
                      </span>
                    ))}
                  </div>
                  <p className="mt-5 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">
                    {l.note} · {l.transitions} allowed transitions
                  </p>
                </>
              )}
            </Block>
          </div>
        </Panel>
      ) : null}

      {tab === 'transitions' ? (
        <Panel title="Allowed status changes" className="rise">
          <div className="px-5 pb-5">
            <Block s={trans} h="h-60">
              {rows => (
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-[0.9rem]">
                    <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                      <tr>
                        {['From', 'To', 'Required event', 'Who', 'Permission', 'State'].map(x => (
                          <th key={x} className="px-3 py-3">
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {rows.map(t => (
                        <tr key={`${t.from}>${t.to}`} className={cn(!t.isActive && 'opacity-50')}>
                          <td className="px-3 py-3 font-medium">{label(t.from)}</td>
                          <td className="px-3 py-3 font-medium">{label(t.to)}</td>
                          <td className="px-3 py-3">{t.requiredEvent}</td>
                          <td className="px-3 py-3">{t.authorizedRole}</td>
                          <td className="px-3 py-3 font-mono text-[0.8rem]">{t.systemOnly ? 'system only' : (t.permissionKey ?? '—')}</td>
                          <td className="px-3 py-3">{t.isActive ? 'Active' : 'Inactive'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Block>
          </div>
        </Panel>
      ) : null}

      {tab === 'history' ? (
        <Panel
          title="Rule change history"
          className="rise"
          action={
            <select value={status} onChange={e => (setStatus(e.target.value as typeof status), setCursors([undefined]))} aria-label="Proposal status" className="h-9 rounded-lg border border-line bg-surface px-2 text-[0.86rem]">
              <option value="">All proposals</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </select>
          }>
          <div className="px-5 pb-5">
            <Block s={props} h="h-40">
              {d =>
                d ? (
                  <>
                    <div className="thin-scroll overflow-x-auto">
                      <table className="w-full min-w-[860px] text-left text-[0.9rem]">
                        <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                          <tr>
                            {['Change', 'Reason event', 'Proposed by', 'Status', 'Decision'].map(x => (
                              <th key={x} className="px-3 py-3">
                                {x}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {d.items.map(p => (
                            <tr key={p.id}>
                              <td className="px-3 py-3">
                                <span className="font-semibold">{p.action === 'ADD' ? 'Allow' : 'Remove'}</span> {label(p.fromStatus)} → {label(p.toStatus)}
                                {p.roleLabel ? <span className="block text-[0.78rem] text-ink-3">{p.roleLabel}</span> : null}
                              </td>
                              <td className="px-3 py-3">{p.reasonEvent}</td>
                              <td className="px-3 py-3">
                                {p.proposedBy}
                                <span className="block text-[0.78rem] text-ink-3">{timeText(p.createdAt)}</span>
                              </td>
                              <td className="px-3 py-3">
                                <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', P_CLS[p.status])}>{label(p.status)}</span>
                              </td>
                              <td className="px-3 py-3 text-[0.84rem]">{p.decidedAt ? `${p.decidedBy ?? '—'} · ${timeText(p.decidedAt)}${p.decisionNote ? ` · ${p.decisionNote}` : ''}` : 'Awaiting Admin & Governance'}</td>
                            </tr>
                          ))}
                          {!d.items.length ? (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-ink-3">
                                No rule change proposals.
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                    {d.next ? (
                      <div className="flex justify-center pt-4">
                        <Button variant="soft" onClick={() => setCursors(c => [...c, d.next])}>
                          Load more
                        </Button>
                      </div>
                    ) : null}
                  </>
                ) : null
              }
            </Block>
          </div>
        </Panel>
      ) : null}

      {propose ? <ProposeDialog onClose={() => setPropose(false)} onDone={() => (setPropose(false), setTab('history'), setCursors([undefined]), setTick(t => t + 1))} /> : null}
    </div>
  );
}

function ProposeDialog({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const [from, setFrom] = useState<StockStatus>('AVAILABLE');
  const [to, setTo] = useState<StockStatus>('QC_HOLD');
  const [action, setAction] = useState<'ADD' | 'REMOVE'>('ADD');
  const [reasonEvent, setReason] = useState('');
  const [roleLabel, setRole] = useState('');
  const write = useWrite();
  const submit = async () => {
    const errs: Record<string, string> = {};
    if (from === to) errs.to = 'From and To must differ.';
    if (reasonEvent.trim().length < 3) errs.reasonEvent = 'Name the event that triggers this change.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(key => L.propose({from, to, action, reasonEvent: reasonEvent.trim(), roleLabel: roleLabel.trim() || null}, key), {success: 'Proposal submitted · awaits Admin & Governance'});
    if (r) onDone();
  };
  const sel = (v: StockStatus, set: (s: StockStatus) => void, l: string) => (
    <select value={v} onChange={e => set(e.target.value as StockStatus)} className={fieldCls} aria-label={l}>
      {STOCK_STATUSES.map(s => (
        <option key={s} value={s}>
          {label(s)}
        </option>
      ))}
    </select>
  );
  return (
    <FieldModal open title="Propose transition rule" sub="Proposals go to Admin & Governance for a decision." primary="Submit proposal" onPrimary={submit} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Change" required>
        <select value={action} onChange={e => setAction(e.target.value as 'ADD' | 'REMOVE')} className={fieldCls} aria-label="Change">
          <option value="ADD">Allow a new transition</option>
          <option value="REMOVE">Remove a transition</option>
        </select>
      </FlowField>
      <FlowField label="From" required>
        {sel(from, setFrom, 'From')}
      </FlowField>
      <FlowField label="To" required>
        {sel(to, setTo, 'To')}
      </FlowField>
      <FlowField label="Reason / triggering event" required>
        <input value={reasonEvent} onChange={e => setReason(e.target.value.slice(0, 200))} className={fieldCls} aria-label="Reason" />
      </FlowField>
      <FlowField label="Who may do it">
        <input value={roleLabel} onChange={e => setRole(e.target.value.slice(0, 80))} placeholder="e.g. QA lead" className={fieldCls} aria-label="Who may do it" />
      </FlowField>
    </FieldModal>
  );
}
