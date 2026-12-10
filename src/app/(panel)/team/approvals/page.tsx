'use client';
import {useState} from 'react';
import {Check, X} from 'lucide-react';
import {orangeBtn, ProductCell, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {Err, TCard, TeamHero, TeamTabs, TModal, TTable, TTd, WithTeam} from '@/components/team/TeamKit';
import type {ApprovalRecord, RecordStatus} from '@/mocks/team.mock';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const REC_TONE: Record<RecordStatus, StatusTone> = {Ready: 'green', Pending: 'orange', Approved: 'green', Rejected: 'red'};

function RecordModal({rec, onClose, onDone}: {rec: ApprovalRecord | null; onClose: () => void; onDone: () => void}) {
  const [busy, setBusy] = useState<'' | 'Approved' | 'Rejected'>('');
  const [err, setErr] = useState('');
  const decide = async (status: 'Approved' | 'Rejected') => {
    if (!rec) return;
    setErr('');
    setBusy(status);
    try {
      await teamRepository.decideRecord(rec.ref, status);
      toast.success(`Request ${status.toLowerCase()}`, `${rec.ref} · ${rec.name}`);
      onDone();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not update the request.');
    } finally {
      setBusy('');
    }
  };
  const decided = rec?.status === 'Approved' || rec?.status === 'Rejected';
  return (
    <TModal open={!!rec} onClose={onClose} title="Record details" subtitle="Review the record, evidence and take the next permitted action.">
      {rec ? (
        <div>
          <div className="flex items-center gap-3 rounded-xl border border-line p-3">
            <ProductCell name={rec.name} sku={rec.sku} emoji={rec.emoji} />
            <span className="ml-auto">
              <Tag tone={REC_TONE[rec.status]}>{rec.status}</Tag>
            </span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[0.8rem]">
            {[
              ['Reference', rec.ref],
              ['Assigned location', rec.location],
              ['Quantity', rec.qty],
              ['Requested by', rec.requestedBy],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[0.7rem] text-ink-3">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
            <div className="col-span-2">
              <dt className="text-[0.7rem] text-ink-3">Reason / evidence</dt>
              <dd>{rec.reason}</dd>
            </div>
          </dl>
          <Err msg={err} />
          <div className="mt-6 flex justify-end gap-3">
            {decided ? (
              <p className="mr-auto self-center text-[0.78rem] text-ink-2">This request has already been {rec.status.toLowerCase()}.</p>
            ) : null}
            <button
              type="button"
              disabled={!!busy || decided}
              onClick={() => decide('Rejected')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red/40 bg-surface px-4 text-[0.84rem] font-semibold text-red shadow-card hover:bg-red-soft disabled:opacity-50">
              <X size={14} /> {busy === 'Rejected' ? 'Rejecting…' : 'Reject'}
            </button>
            <button type="button" disabled={!!busy || decided} onClick={() => decide('Approved')} className={orangeBtn}>
              <Check size={14} /> {busy === 'Approved' ? 'Approving…' : 'Approve'}
            </button>
          </div>
        </div>
      ) : null}
    </TModal>
  );
}

export default function PendingApprovalsPage() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <WithTeam>
      {(d, reload) => (
        <>
          <TeamHero title="Pending Approval Requests" subtitle="Review status, relevant records, evidence and next permitted action." onRefresh={reload} />
          <TeamTabs active="approvals" />
          <TCard title="Records & status">
            <TTable head={['Reference', 'Record', 'Assigned location', 'Status', 'Action']} minW={700}>
              {d.records.map(r => (
                <tr key={r.ref}>
                  <TTd>{r.ref}</TTd>
                  <TTd>
                    <ProductCell name={r.name} sku={r.sku} emoji={r.emoji} />
                  </TTd>
                  <TTd>{r.location}</TTd>
                  <TTd>
                    <Tag tone={REC_TONE[r.status]}>{r.status}</Tag>
                  </TTd>
                  <TTd>
                    <SmallBtn onClick={() => setOpen(r.ref)}>View details</SmallBtn>
                  </TTd>
                </tr>
              ))}
            </TTable>
          </TCard>
          <RecordModal
            rec={d.records.find(r => r.ref === open) ?? null}
            onClose={() => setOpen(null)}
            onDone={() => {
              setOpen(null);
              reload();
            }}
          />
        </>
      )}
    </WithTeam>
  );
}
