'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Loader2} from 'lucide-react';
import {InfoBox, Panel, RecvHeader, StatTile, outlineBtn} from '@/components/inbound/InboundParts';
import {FormModal} from '@/components/inbound/GateKit';
import {Badge, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {QcResult} from '@/mocks/inbound.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const RESULT_TONE: Record<QcResult, 'green' | 'amber' | 'red'> = {Pass: 'green', Review: 'amber', Fail: 'red'};
const NEXT: Record<QcResult, QcResult> = {Pass: 'Review', Review: 'Fail', Fail: 'Pass'};

/** Figma W6.10 "Inbound Quality Inspection" with its "QC hold / quarantine" dialog. */
export default function InboundInspectionPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.qc);
  const [busy, setBusy] = useState<'' | 'accepted' | 'rejected' | 'variance'>('');
  const [reject, setReject] = useState(false);
  const d = res.data;

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const st = d.state;
  const accepted = d.received - d.damaged;
  const closed = st.decision !== 'open';
  const status = st.decision === 'accepted' ? {label: 'Accepted', tone: 'green' as const} : st.decision === 'rejected' ? {label: 'Rejected · on hold', tone: 'red' as const} : {label: 'In progress', tone: 'amber' as const};

  const cycle = async (id: string, r: QcResult) => {
    try {
      await inboundRepository.setQcResult(id, NEXT[r]);
      res.retry();
    } catch (e) {
      toast.error('Check not updated', (e as Error).message);
    }
  };
  const decide = async (k: 'accepted' | 'rejected' | 'variance') => {
    setBusy(k);
    try {
      const s = await inboundRepository.qcDecision(k);
      res.retry();
      setReject(false);
      if (k === 'accepted') toast.success(`${fmt(accepted)} units accepted`, `${d.damaged} damaged units stay in quarantine.`);
      else if (k === 'rejected') toast.success('Receipt rejected & held', `${fmt(d.received)} units on hold for ${d.vendor}.`);
      else {
        toast.success('Variance recorded', `${s.variance} · raise a vendor debit note`);
        router.push('/receiving/debit-note');
      }
    } catch (e) {
      toast.error('Not saved', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.10" title="Inbound Quality Inspection" subtitle="Inspect received batches before acceptance and release." />

      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Shipment">{d.shipment}</InfoBox>
        <InfoBox label="Purchase order">{d.po}</InfoBox>
        <InfoBox label="Vendor">{d.vendor}</InfoBox>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile upper={false} label="Received" value={d.received} hint="Units" />
        <StatTile upper={false} label="Sample size" value={d.sample} hint="QA sampling plan" />
        <StatTile upper={false} label="Accepted" value={accepted} hint={st.decision === 'accepted' ? 'Released for put-away' : 'Pending release'} />
        <StatTile upper={false} label="On hold" value={st.decision === 'rejected' ? d.received : d.damaged} hint={st.decision === 'rejected' ? 'Whole receipt' : 'Damaged'} />
      </div>

      <Panel>
        <div className="mb-2 flex items-center gap-3">
          <h2 className="flex-1 text-[1.3rem] font-semibold tracking-tight">Inspection checklist</h2>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <ul className="divide-y divide-transparent">
          {st.checklist.map(c => (
            <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[1fr_1.2fr_auto]">
              <span className="text-[1rem] font-medium">{c.item}</span>
              <span className="col-span-2 row-start-2 text-[0.92rem] text-ink-2 sm:col-span-1 sm:row-start-auto sm:text-center">{c.note}</span>
              <button
                onClick={() => cycle(c.id, c.result)}
                disabled={closed}
                title={closed ? 'Inspection closed' : `Change to ${NEXT[c.result]}`}
                aria-label={`${c.item}: ${c.result}. Change to ${NEXT[c.result]}`}
                className="col-start-2 row-start-1 justify-self-end disabled:cursor-default sm:col-start-auto sm:row-start-auto">
                <Badge tone={RESULT_TONE[c.result]} className={cn(!closed && 'cursor-pointer hover:brightness-95')}>
                  {c.result}
                </Badge>
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="px-4">
        <p className="font-semibold text-ink-2">{st.decision === 'rejected' ? 'Receipt on hold' : 'Hold damaged units'}</p>
        <p className="mt-0.5 text-[0.92rem] text-ink-2">
          {st.decision === 'rejected'
            ? `All ${fmt(d.received)} units are held in quarantine pending vendor resolution.`
            : `Keep the ${d.damaged} affected units in quarantine; accepted stock remains subject to applicable QA release.`}
          {st.variance ? ` Variance ${st.variance} recorded.` : ''}
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Link href={`/receiving/verify/${d.shipment}`} className={outlineBtn}>
          Back to verification
        </Link>
        <button onClick={() => decide('variance')} disabled={busy !== ''} className={outlineBtn}>
          {busy === 'variance' ? <Loader2 size={15} className="animate-spin" /> : null} Record variance
        </button>
        <button onClick={() => setReject(true)} disabled={busy !== '' || closed} className={outlineBtn}>
          Reject &amp; hold
        </button>
        <button
          onClick={() => (st.decision === 'accepted' ? router.push('/put-away') : decide('accepted'))}
          disabled={busy !== '' || st.decision === 'rejected'}
          className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[0.95rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60">
          {busy === 'accepted' ? <Loader2 size={15} className="animate-spin" /> : null}
          {st.decision === 'accepted' ? 'Continue to put-away' : `Accept ${fmt(accepted)} units`}
        </button>
      </div>

      <FormModal
        open={reject}
        onClose={() => setReject(false)}
        title="QC hold / quarantine"
        desc="Keep affected stock in quarantine until an authorized reinspection."
        fields={[
          {label: 'Batch', value: 'FED-004 · B2408'},
          {label: 'Hold quantity', value: '5 bags', edit: true},
          {label: 'Reason', value: 'Damaged packaging · reinspection required', edit: true},
        ]}
        primary={busy === 'rejected' ? 'Requesting…' : 'Request reinspection'}
        onPrimary={v => {
          if (!/^\d+/.test(v[1].trim())) return toast.error('Enter a hold quantity', 'For example: 5 bags');
          void decide('rejected').then(() => toast.info('Reinspection requested', `${v[1]} of FED-004 · B2408 held · ${v[2]}`));
        }}
      />
    </div>
  );
}
