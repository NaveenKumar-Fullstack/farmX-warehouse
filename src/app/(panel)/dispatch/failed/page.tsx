'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Search, X} from 'lucide-react';
import {DR} from '@/components/dispatch/DispatchKit';
import {PickSelect, pbtn} from '@/components/pickpack/PickKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {RESCHEDULE_SLOTS, type FailedState} from '@/mocks/dispatch-plan.mock';
import {dispatchPlanRepository as repo, type FailedData} from '@/repositories/dispatch-plan.repository';

export default function FailedDeliveryPage() {
  const {status, data, error, retry} = useResource(repo.failed);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Failed data={data} />;
}

const RTO_REASONS = ['Customer unavailable', 'Customer refused delivery', 'Address not serviceable', 'Damaged in transit'];

const StateTag = ({s}: {s: string}) => (
  <span className={cn('rounded-md px-2.5 py-1 text-[0.78rem] font-medium', s === 'Review required' || s === 'Approval required' ? 'bg-[#fff3e0] text-[#c2410c]' : 'bg-green-soft text-[#128a5c]')}>{s}</span>
);

function Failed({data}: {data: FailedData}) {
  const router = useRouter();
  const [f, setF] = useState<FailedState>(data.state);
  const [dialog, setDialog] = useState<'reschedule' | 'return' | null>(null);
  const [slot, setSlot] = useState(RESCHEDULE_SLOTS[0]);
  const [reason, setReason] = useState(RTO_REASONS[0]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState<string | null>(null);

  const decided = f.status !== 'Failed';
  const rows = q ? f.history.filter(r => Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase())) : f.history;

  const confirm = async () => {
    if (!dialog) return;
    setBusy(true);
    try {
      const next = await repo.resolveFailed(dialog === 'reschedule' ? {kind: 'reschedule', slot, note} : {kind: 'return', reason, note});
      setF(next);
      toast.success(dialog === 'reschedule' ? 'Delivery rescheduled' : 'Return to origin approved', dialog === 'reschedule' ? `Redelivery booked for ${slot}.` : 'Consignment will be returned to Mother WH – Eluru.');
      setDialog(null);
      setNote('');
    } catch (e) {
      toast.error('Could not record decision', (e as Error).message);
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[0.8rem] text-ink-2">
            <Link href="/dashboard" className="hover:text-brand">
              Home
            </Link>
            <span>/</span>
            <Link href={DR.dashboard} className="hover:text-brand">
              Dispatch
            </Link>
            <span>/</span>
            <span>W11.10</span>
          </nav>
          <h1 className="mt-2 text-[clamp(1.5rem,2.4vw,1.85rem)] leading-tight font-bold tracking-tight">Failed Delivery</h1>
          <p className="mt-1.5 text-[0.88rem] text-ink-2">Record failed attempt and choose redelivery or return to origin.</p>
        </div>
        <span className="rounded-md bg-[#fff6e0] px-2.5 py-1 text-[0.8rem] font-medium text-[#b4570d]">W11.10</span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Attempt', f.attempt],
          ['Reason', f.reason],
          ['Next slot', f.nextSlot],
          ['Status', f.status],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-line bg-surface px-4 py-3.5">
            <p className="text-[0.78rem] text-ink-2">{k}</p>
            <p className={cn('mt-1.5 text-[1.45rem] leading-tight font-semibold', k === 'Status' && f.status !== 'Failed' && 'text-brand')}>{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-[1.1rem] font-semibold">Resolution decision</h2>
          <p className="mt-2.5 text-[0.84rem] text-ink-2">{decided ? (f.status === 'Rescheduled' ? 'Redelivery approved' : 'Return to origin approved') : 'Redelivery or return to origin'}</p>
          <ol className="mt-2">
            {f.steps.map((s, i) => (
              <li key={s.label} className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 py-4">
                <span className="text-[0.9rem] font-semibold text-brand">{String(i + 1).padStart(2, '0')}</span>
                <span className="text-center text-[0.92rem] font-medium">{s.label}</span>
                <StateTag s={s.state} />
              </li>
            ))}
          </ol>
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-[1.1rem] font-semibold">Review decision</h2>
          <div className="mt-3 rounded-lg border border-line px-4 py-2.5">
            <p className="text-[0.78rem] text-ink-2">Owner</p>
            <p className="mt-0.5 text-[0.92rem] font-medium">QA / authorized supervisor</p>
          </div>
          <div className="mt-3">
            <StateTag s={f.approval} />
          </div>
          <p className="mt-3 text-[0.78rem] text-ink-2">Audit trail retained. Required controls cannot be bypassed.</p>
          {f.decidedAt ? <p className="mt-1 text-[0.74rem] text-ink-3">Decision recorded {f.decidedAt}</p> : null}
        </section>
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center gap-3 px-4 py-3">
          <h2 className="flex-1 text-[1.1rem] font-semibold">Attempt history</h2>
          {q === null ? (
            <button type="button" onClick={() => setQ('')} className="text-[0.8rem] text-ink-2 hover:text-brand">
              Search / Filter
            </button>
          ) : (
            <span className="relative flex items-center">
              <Search size={13} className="pointer-events-none absolute left-2.5 text-ink-3" />
              <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search attempts" aria-label="Search attempts" className="h-8 w-[200px] rounded-lg border border-line bg-surface pr-7 pl-7 text-[0.8rem] outline-none focus:border-brand" />
              <button type="button" aria-label="Clear search" onClick={() => setQ(null)} className="absolute right-2 text-ink-3 hover:text-ink">
                <X size={13} />
              </button>
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[0.82rem]">
            <thead className="border-y border-line bg-muted/60 text-left text-ink-2">
              <tr>
                {['Attempt', 'Date', 'Reason', 'Decision'].map(h => (
                  <th key={h} className="px-2.5 py-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.attempt} className="border-t border-line first:border-t-0">
                  <td className="px-2.5 py-2.5">{r.attempt}</td>
                  <td className="px-2.5 py-2.5">{r.date}</td>
                  <td className="px-2.5 py-2.5">{r.reason}</td>
                  <td className="px-2.5 py-2.5">{r.decision}</td>
                </tr>
              ))}
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2.5 py-6 text-center text-ink-2">
                    No attempts match “{q}”.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => router.push(DR.tracking)} className={pbtn('white', 'rounded-lg px-3 text-[0.86rem] font-medium shadow-none')}>
          Tracking
        </button>
        <button type="button" disabled={decided} onClick={() => setDialog('return')} className={pbtn('white', 'rounded-lg px-3 text-[0.86rem] font-medium shadow-none')}>
          Return to origin
        </button>
        <button type="button" disabled={decided} onClick={() => setDialog('reschedule')} className={pbtn('orange', 'rounded-lg px-4 text-[0.84rem]')}>
          Reschedule delivery
        </button>
      </div>

      <Modal open={!!dialog} onClose={() => !busy && setDialog(null)} label={dialog === 'reschedule' ? 'Reschedule delivery' : 'Return to origin'} className="max-w-md p-6">
        <ModalClose onClick={() => !busy && setDialog(null)} />
        <h2 className="text-[1.15rem] font-bold">{dialog === 'reschedule' ? 'Reschedule delivery?' : 'Return to origin?'}</h2>
        <p className="mt-1.5 text-[0.86rem] text-ink-2">{dialog === 'reschedule' ? 'Book a redelivery slot for attempt 2. The customer will be notified of the new slot.' : 'The consignment will be returned to Mother WH – Eluru and the order closed for this attempt.'}</p>
        <div className="mt-4 space-y-3">
          {dialog === 'reschedule' ? (
            <label className="block text-[0.82rem] font-medium">
              Redelivery slot
              <PickSelect label="Redelivery slot" value={slot} options={RESCHEDULE_SLOTS} onChange={setSlot} className="mt-1.5 w-full" />
            </label>
          ) : (
            <label className="block text-[0.82rem] font-medium">
              Return reason
              <PickSelect label="Return reason" value={reason} options={RTO_REASONS} onChange={setReason} className="mt-1.5 w-full" />
            </label>
          )}
          <label className="block text-[0.82rem] font-medium">
            Supervisor note <span className="font-normal text-ink-3">(optional)</span>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={300} className="mt-1.5 w-full rounded-xl border border-line bg-surface p-3 text-[0.86rem] outline-none focus:border-brand" />
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" disabled={busy} onClick={() => setDialog(null)} className={pbtn('white')}>
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={confirm} className={pbtn(dialog === 'return' ? 'outline-red' : 'orange')}>
            {busy ? 'Saving…' : dialog === 'reschedule' ? 'Confirm reschedule' : 'Confirm return'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
