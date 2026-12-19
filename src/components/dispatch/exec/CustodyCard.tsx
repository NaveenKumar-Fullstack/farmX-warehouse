'use client';
/** Supervisor side of the driver app pickup: what the driver scanned and checked, then Confirm or Send back. */
import {useState} from 'react';
import {Check, ClipboardCheck, RefreshCw, Snowflake, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {PTag, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {dispatchExecRepository as repo, type CustodyStatus, type IssueAction} from '@/repositories/dispatch-exec.repository';
import {useCan} from '@/store/shell';
import {dt, Notice, num, refusal, usePoll, words} from './ExecKit';

const ACTIONS: {key: IssueAction; label: string}[] = [
  {key: 'ACCEPT_AS_IS', label: 'Accept as it is'},
  {key: 'REMOVE_PACKAGES', label: 'Take the boxes off'},
  {key: 'REPACKED', label: 'Boxes were repacked'},
];
const ORDER: CustodyStatus[] = ['SUBMITTED', 'DRAFT', 'ACCEPTED'];

export function CustodyCard({tripId, warehouseId, accepted, onDone}: {tripId: string; warehouseId: string; /** The trip already carries the accepted pickup. */ accepted: boolean; onDone: () => void}) {
  const can = useCan()('logistics.custody_ack');
  const tick = usePoll(20_000, can && !accepted);
  const s = useLoad(
    async sig => {
      if (!can) return null;
      for (const status of accepted ? (['ACCEPTED'] as const) : ORDER) {
        const row = await repo.custodyOfTrip({tripId, warehouseId, status}, sig);
        if (row) return repo.custody(row.custodyId, sig);
      }
      return null;
    },
    [tripId, warehouseId, accepted, can, tick],
  );
  const w = useWrite();
  const [reject, setReject] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [action, setAction] = useState<IssueAction>('ACCEPT_AS_IS');

  if (!can)
    return (
      <Notice tone={accepted ? 'green' : 'grey'}>
        {accepted ? 'The driver pickup is confirmed.' : 'The driver confirms the pickup in the app. A supervisor with the custody permission has to accept it here.'}
      </Notice>
    );

  return (
    <div className="space-y-3">
      <Block s={s}>
        {c => {
          if (!c)
            return (
              <Notice tone="grey">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1">{accepted ? 'The pickup is confirmed. Its details are no longer in the recent list.' : 'The driver has not started the pickup in the app yet.'}</span>
                  <button type="button" onClick={s.retry} className="inline-flex items-center gap-1 font-semibold text-brand">
                    <RefreshCw size={13} /> Check again
                  </button>
                </span>
              </Notice>
            );
          const open = c.issues.filter(i => i.status === 'OPEN');
          const submitted = c.status === 'SUBMITTED';
          const bad = c.readings.filter(r => r.status === 'EXCURSION').length;
          return (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <PTag tone={c.status === 'ACCEPTED' ? 'green' : submitted ? 'orange' : 'grey'} check={c.status === 'ACCEPTED'}>
                  {c.status === 'ACCEPTED' ? 'Pickup confirmed' : submitted ? 'Waiting for your confirmation' : 'Driver is scanning'}
                </PTag>
                <span className="text-[0.8rem] text-ink-2">
                  {c.driver?.name ?? 'Driver'} · {num(c.scannedCount)} of {num(c.expectedCount)} boxes
                </span>
                {c.submittedAt ? <span className="text-[0.76rem] text-ink-3">Submitted {dt(c.submittedAt)}</span> : null}
              </div>
              {c.rejectReason && c.status !== 'ACCEPTED' ? <Notice>Sent back: {c.rejectReason}</Notice> : null}

              <div className="max-h-[220px] overflow-auto rounded-xl border border-line">
                <table className="w-full min-w-[420px] text-left text-[0.8rem]">
                  <thead className="sticky top-0 bg-surface text-[0.7rem] tracking-wide text-ink-2 uppercase">
                    <tr className="border-b border-line">
                      <th className="px-3 py-2.5 font-semibold">Box</th>
                      <th className="px-3 py-2.5 font-semibold">Seal</th>
                      <th className="px-3 py-2.5 font-semibold">Driver scan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.boxes.length ? (
                      c.boxes.map(b => (
                        <tr key={b.packageId} className="border-b border-line last:border-0">
                          <td className="px-3 py-2.5 font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              {b.label} {b.cold ? <Snowflake size={13} className="text-sky" aria-label="Cold chain box" /> : null}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">{b.sealNo ?? '—'}</td>
                          <td className="px-3 py-2.5">{b.holdActive ? <PTag tone="red">On hold</PTag> : b.scanned ? <PTag tone="green" check>Scanned</PTag> : <PTag>Not scanned</PTag>}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-6 text-center text-ink-3">
                          No boxes on this pickup.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {c.conditionItems.length ? (
                <div className="rounded-xl border border-brand/15 bg-orange-soft/50 p-3.5">
                  <p className="flex items-center gap-2 text-[0.84rem] font-bold">
                    <ClipboardCheck size={15} className="text-brand" /> Condition checks by the driver
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[0.82rem]">
                    {c.conditionItems.map(i => {
                      const r = c.checks.find(x => x.key === i.key);
                      return (
                        <li key={i.key} className="flex items-start gap-2">
                          <span className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full', r?.ok ? 'bg-green text-white' : r ? 'bg-red text-white' : 'border border-line-strong')}>{r?.ok ? <Check size={10} strokeWidth={3} /> : null}</span>
                          <span className="min-w-0">{i.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {c.readings.length ? (
                <Notice tone={bad ? 'red' : 'green'}>
                  {num(c.readings.length)} temperature readings, {bad ? `${num(bad)} outside the allowed range.` : 'all inside the allowed range.'}
                </Notice>
              ) : null}

              {c.issues.length ? (
                <ul className="space-y-2">
                  {c.issues.map(i => (
                    <li key={i.issueId} className="flex flex-wrap items-start gap-3 rounded-xl border border-line p-3 text-[0.82rem]">
                      <TriangleAlert size={16} className={cn('mt-0.5 shrink-0', i.status === 'OPEN' ? 'text-red' : 'text-ink-3')} />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {words(i.type)} · {num(i.packageIds.length)} box{i.packageIds.length === 1 ? '' : 'es'}
                        </p>
                        {i.note ? <p className="break-words text-ink-2">{i.note}</p> : null}
                        {i.status !== 'OPEN' ? <p className="text-[0.76rem] text-ink-3">{words(i.resolution)} · {i.resolutionNote ?? ''}</p> : null}
                      </div>
                      {i.status === 'OPEN' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAction('ACCEPT_AS_IS');
                            setIssue(i.issueId);
                          }}
                          className="rounded-lg border border-brand/50 px-3 py-1.5 text-[0.78rem] font-semibold text-brand hover:bg-orange-soft">
                          Resolve
                        </button>
                      ) : (
                        <PTag tone="green">Resolved</PTag>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}

              {submitted ? (
                <>
                  {open.length ? <Notice>Resolve the open issue{open.length > 1 ? 's' : ''} before you confirm.</Notice> : null}
                  <div className="flex flex-wrap gap-2.5">
                    <button type="button" disabled={w.busy} onClick={() => setReject(true)} className={pbtn('outline-red', 'h-10 flex-1 text-[0.84rem]')}>
                      Send back
                    </button>
                    <button
                      type="button"
                      disabled={w.busy || open.length > 0}
                      onClick={async () => {
                        const r = await w.run(k => repo.confirmCustody(c.custodyId, c.version, k), {success: 'Pickup confirmed. The trip updates in a few seconds.', reload: s.retry, onError: refusal('Could not confirm the pickup', s.retry)});
                        if (!r) return;
                        s.retry();
                        onDone();
                        // the trip gets the confirmation through an event, so read it once more shortly after
                        setTimeout(onDone, 4000);
                      }}
                      className={pbtn('orange', 'h-10 flex-[2] text-[0.84rem]')}>
                      <Check size={15} strokeWidth={3} /> {w.busy ? 'Confirming…' : 'Confirm pickup'}
                    </button>
                  </div>
                </>
              ) : null}

              <ReasonDialog
                open={reject}
                title="Send the pickup back"
                sub="The driver sees this reason in the app and has to submit the pickup again."
                primary="Send back"
                tone="red"
                busy={w.busy}
                fieldErrors={w.fieldErrors}
                onClose={() => setReject(false)}
                onSubmit={async reason => {
                  const r = await w.run(async k => (await repo.rejectCustody(c.custodyId, {reason, expectedVersion: c.version}, k), true), {success: 'Pickup sent back to the driver', reload: s.retry, onError: refusal('Could not send it back', s.retry)});
                  if (r) {
                    setReject(false);
                    s.retry();
                  }
                }}
              />
              <ReasonDialog
                open={issue !== null}
                title="Resolve the issue"
                primary="Save"
                busy={w.busy}
                fieldErrors={w.fieldErrors}
                onClose={() => setIssue(null)}
                onSubmit={async note => {
                  if (!issue) return;
                  const r = await w.run(async k => (await repo.resolveIssue(c.custodyId, issue, {action, note}, k), true), {success: 'Issue resolved', reload: s.retry, onError: refusal('Could not resolve the issue', s.retry)});
                  if (r) {
                    setIssue(null);
                    s.retry();
                  }
                }}>
                <FlowField label="Decision" required>
                  <select aria-label="Decision" value={action} onChange={e => setAction(e.target.value as IssueAction)} className={fieldCls}>
                    {ACTIONS.map(a => (
                      <option key={a.key} value={a.key}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </FlowField>
              </ReasonDialog>
            </>
          );
        }}
      </Block>
    </div>
  );
}
