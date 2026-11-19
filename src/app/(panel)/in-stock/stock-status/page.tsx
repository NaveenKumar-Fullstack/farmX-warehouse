'use client';
import {Fragment, useState} from 'react';
import {ArrowRight, ChevronDown, X} from 'lucide-react';
import {OutlineBtn, Panel, StockHeader, StockTabs, SubTabs} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

type Tab = 'overview' | 'transitions' | 'history';

function ProposeDialog({open, states, note, onClose, onDone}: {open: boolean; states: string[]; note: string; onClose: () => void; onDone: () => void}) {
  const [from, setFrom] = useState(states[0] ?? '');
  const [to, setTo] = useState(states[0] ?? '');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      const p = await warehouseRepository.ledger.proposeRule({from, to, reason});
      toast.success('Proposal submitted', `${p.id} · ${p.from} → ${p.to} awaits Admin & Governance`);
      setReason('');
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const sel = 'h-11 w-full appearance-none rounded-lg border border-line-strong bg-surface pr-9 pl-3 text-[0.92rem] outline-none focus:border-brand';
  return (
    <Modal open={open} onClose={onClose} label="Propose transition rule" className="max-w-[580px] p-6">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <p className="text-[1.2rem] font-semibold">Propose transition rule</p>
          <p className="text-[0.86rem] text-ink-2">FarmX · In-stock Management</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
          <X size={15} />
        </button>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4">
        {(
          [
            ['From', from, setFrom],
            ['To', to, setTo],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">{label}</span>
            <span className="relative block">
              <select value={value} onChange={e => (set(e.target.value), setErr(''))} className={sel}>
                {states.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
            </span>
          </label>
        ))}
      </div>
      <label className="mt-4 block">
        <span className="mb-1.5 block text-[0.88rem] font-semibold">Reason and required event</span>
        <textarea value={reason} onChange={e => (setReason(e.target.value.slice(0, 300)), setErr(''))} rows={4} className="w-full resize-none rounded-lg border border-line-strong bg-surface p-3 text-[0.92rem] outline-none focus:border-brand" />
      </label>
      {err ? <p className="mt-2 text-[0.84rem] font-medium text-red">{err}</p> : null}
      <p className="mt-4 rounded-lg border border-amber/30 bg-amber-soft px-4 py-3 text-[0.88rem] text-[#9a3412] dark:text-amber">{note}</p>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button loading={busy} onClick={submit}>
          Submit proposal
        </Button>
      </div>
    </Modal>
  );
}

export default function StockStatusLifecyclePage() {
  const res = useResource(warehouseRepository.ledger.lifecycle);
  const [tab, setTab] = useState<Tab>('overview');
  const [propose, setPropose] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const states = [...d.journey, ...d.sideStates];

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Status Lifecycle" title="Stock Status Lifecycle" badge="W4.11" subtitle="View and manage permitted stock status transitions." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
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
          <div className="px-6 pb-6">
            <ol className="thin-scroll flex items-center gap-2 overflow-x-auto pb-2">
              {d.journey.map((s, i) => (
                <Fragment key={s}>
                  <li className="flex w-28 shrink-0 flex-col items-center gap-2 rounded-xl border border-green/25 bg-green-soft/70 px-2 py-4 text-center">
                    <span className="grid size-6 place-items-center rounded-full bg-[#0f6b47] text-[0.74rem] font-bold text-white">{i + 1}</span>
                    <span className="text-[0.9rem] font-semibold">{s}</span>
                  </li>
                  {i < d.journey.length - 1 ? <ArrowRight size={14} className="shrink-0 text-brand" aria-hidden /> : null}
                </Fragment>
              ))}
            </ol>
            <h3 className="mt-6 mb-3 text-[0.94rem] font-semibold">Controlled side states</h3>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {d.sideStates.map(s => (
                <li key={s} className="rounded-lg border border-[#f6c89b] bg-orange-soft px-3 py-3 text-center text-[0.9rem] font-semibold dark:border-[#5a3a1e]">
                  {s}
                </li>
              ))}
            </ul>
            <p className="mt-6 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">{d.note}</p>
            <div className="mt-6 flex justify-end">
              <Button size="lg" onClick={() => setTab('transitions')}>
                View allowed transitions
              </Button>
            </div>
          </div>
        </Panel>
      ) : null}

      {tab === 'transitions' ? (
        <Panel title="Allowed status changes" className="rise" action={<OutlineBtn onClick={() => setPropose(true)}>Review rule</OutlineBtn>}>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.84rem] font-semibold">
                <tr>
                  <th className="px-3 py-3 pl-6">From</th>
                  <th className="px-3 py-3">To</th>
                  <th className="px-3 py-3">Required event</th>
                  <th className="px-3 py-3 pr-6">Authorized role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.transitions.map(t => (
                  <tr key={`${t.from}-${t.to}`} className="hover:bg-surface-2">
                    <td className="px-3 py-3.5 pl-6 font-medium">{t.from}</td>
                    <td className="px-3 py-3.5">{t.to}</td>
                    <td className="px-3 py-3.5">{t.event}</td>
                    <td className="px-3 py-3.5 pr-6">{t.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      {tab === 'history' ? (
        <Panel title="Rule change history" className="rise">
          <div className="thin-scroll overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Change</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.proposals.map(p => (
                  <tr key={p.id}>
                    <td className="px-4 py-3.5 whitespace-nowrap">{p.date}</td>
                    <td className="px-3 py-3.5">
                      <b>
                        {p.id}: {p.from} → {p.to}
                      </b>
                      <span className="block text-[0.84rem] text-ink-2">{p.reason}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <span className={cn('rounded-full px-2.5 py-0.5 text-[0.78rem] font-semibold', p.status === 'Approved' ? 'bg-green-soft text-green' : p.status === 'Rejected' ? 'bg-red-soft text-red' : 'bg-amber-soft text-[#b45309] dark:text-amber')}>{p.status}</span>
                    </td>
                  </tr>
                ))}
                {!d.proposals.length ? (
                  <tr>
                    <td colSpan={3} className="py-20 text-center text-ink-2">
                      No records match your selection.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      ) : null}

      <ProposeDialog open={propose} states={states} note={d.proposalNote} onClose={() => setPropose(false)} onDone={() => (setPropose(false), setTab('history'), res.retry())} />
    </div>
  );
}
