'use client';
/**
 * 09 / 4 Batch Recall (D-77 W14.06 / W14.11, W16.07). Recall cases are network-wide (GLOBAL quality.view to read,
 * GLOBAL quality.recall_initiate to open / close / resend). Approve / reject are admin-only: not shown. Batch
 * decisions from the panel: QUARANTINE only (RELEASE needs GLOBAL keys, RECALL goes through a recall case).
 */
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {toast} from '@/store';
import {qualityRepository as R, RECALL_STATUSES, type Decision} from '@/repositories/quality.repository';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, CsvButton, nf, pct, dateText, humanize, btn, primary} from '../QualityFlow';
import {DetailModal, KeyList, Loaded, ReasonModal, Input, useKeyset, useWrite, shortId} from './kit';

export function RecallScreen() {
  const s = useQScope();
  const [view, setView] = useState<'recalls' | 'batch'>('recalls');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="recall" section="Batch Recall" sectionSub="View near-expiry, quarantined, recall and blocked lots by consignment.">
      <GFCard title="Recall cases and batch decisions">
        <Tabs
          tabs={[
            {key: 'recalls', label: 'Recall cases'},
            {key: 'batch', label: 'Batch QA decisions'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'recalls' ? s.canGlobal(QK.view) ? <Recalls /> : <Note tone="orange">Recall cases are network-wide: reading them needs a global quality.view grant (Super Admin / central QA).</Note> : <BatchDecisions />}
      </GFCard>
    </GFPage>
  );
}

function Recalls() {
  const s = useQScope();
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const list = useKeyset((cursor, signal) => R.recalls({status: status || undefined, cursor}, {signal}), [status]);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={[{key: '', label: 'All'}, ...RECALL_STATUSES.map(k => ({key: k, label: humanize(k)}))]} value={status} onChange={setStatus} />
        {s.canGlobal(QK.recall) ? (
          <button type="button" className={primary} onClick={() => setCreate(true)}>
            Open recall case
          </button>
        ) : null}
      </div>
      <KeyList res={list} empty="No recall cases.">
        {items => (
          <RTable head={['Recall', 'Batch', 'Reason', 'Initiated', 'Notices', 'Completeness', 'Status']}>
            {items.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(r.id)}>
                <RTd className="font-semibold">{r.recallNo}</RTd>
                <RTd>{r.batchNo ?? shortId(r.batchId)}</RTd>
                <RTd>{r.reason}</RTd>
                <RTd>
                  {dateText(r.initiatedAt)}
                  {r.auto ? ' · auto' : ''}
                </RTd>
                <RTd>
                  {nf(r.notices.acknowledged)} / {nf(r.notices.total)}
                </RTd>
                <RTd>{pct(r.completenessPct)}</RTd>
                <RTd>
                  <QPill status={r.status} label={r.statusLabel} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <RecallModal id={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
      {create ? <OpenRecall onClose={() => setCreate(false)} onDone={list.reload} /> : null}
    </>
  );
}

function OpenRecall({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const [batchId, setBatchId] = useState('');
  return (
    <ReasonModal
      open
      title="Open recall case"
      sub="The batch is quarantined now; a Super Admin approves the recall (admin panel), then buyers are notified."
      primary="Open recall"
      tone="red"
      success="Recall case opened"
      onClose={onClose}
      reload={onDone}
      submit={(reason, k) => R.openRecall({batchId: batchId.trim(), reason}, k)}>
      <Input label="Batch ID" value={batchId} onChange={setBatchId} required />
    </ReasonModal>
  );
}

function RecallModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.recall(id, {signal: sig}), [id]);
  const trace = useLoad(sig => R.recallTrace(id, {signal: sig}), [id]);
  const notices = useLoad(sig => R.recallNotices(id, {signal: sig}), [id]);
  const w = useWrite();
  const [closing, setClosing] = useState(false);
  const reload = () => (res.retry(), notices.retry(), onChanged());
  const r = res.data;
  const g = s.canGlobal(QK.recall);
  return (
    <DetailModal
      open
      wide
      title={r ? `Recall ${r.recallNo}` : 'Recall case'}
      sub={r ? <QPill status={r.status} label={r.statusLabel} /> : null}
      onClose={onClose}
      actions={
        r ? (
          <>
            <CsvButton path={R.recallReportPath(r.id)} name={`${r.recallNo}-notices.csv`} label="Notices CSV" />
            {g && r.status === 'APPROVED' ? (
              <button
                type="button"
                className={btn}
                disabled={w.busy}
                onClick={async () => {
                  const x = await w.run(k => R.resendNotices(r.id, k), {
                    reload,
                  });
                  if (x) {
                    toast.success(`${x.resent} notices re-sent`, `Next resend after ${x.cooldownMinutes} minutes`);
                    notices.retry();
                  }
                }}>
                Resend unacknowledged notices
              </button>
            ) : null}
            {g && r.status === 'APPROVED' ? (
              <button type="button" className={primary} onClick={() => setClosing(true)}>
                Close recall
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {r => (
          <Facts
            rows={[
              ['Batch', r.batchNo ?? r.batchId],
              ['Reason', r.reason],
              ['Initiated', `${dateText(r.initiatedAt, true)}${r.auto ? ' (automatic)' : ''}`],
              ['Decided', r.decidedAt ? `${dateText(r.decidedAt, true)} · ${r.decisionNote ?? ''}` : 'Waiting for Super Admin'],
              ['Notices', `${nf(r.notices.acknowledged)} of ${nf(r.notices.total)} acknowledged (${pct(r.completenessPct)})`],
              ['Closed', r.closedAt ? `${dateText(r.closedAt, true)} · ${r.closeNote ?? ''}` : '—'],
            ]}
          />
        )}
      </Loaded>
      <Loaded res={trace}>
        {t => (
          <>
            <h3 className="text-[0.86rem] font-semibold">Where the batch is</h3>
            {t.warehouses === 'NOT_AVAILABLE' ? (
              <Note tone="orange">Live stock is not available right now (warehouse service did not answer): —</Note>
            ) : (
              <RTable head={['Warehouse', 'Available', 'QC hold', 'Reserved', 'Quarantined', 'Damaged', 'On hand']} minW={620}>
                {t.warehouses.map(x => (
                  <tr key={x.warehouseId}>
                    <RTd>{shortId(x.warehouseId)}</RTd>
                    <RTd>{nf(x.available)}</RTd>
                    <RTd>{nf(x.qcHold)}</RTd>
                    <RTd>{nf(x.reserved)}</RTd>
                    <RTd>{nf(x.quarantined)}</RTd>
                    <RTd>{nf(x.damaged)}</RTd>
                    <RTd>{nf(x.onHand)}</RTd>
                  </tr>
                ))}
              </RTable>
            )}
            <p className="text-[0.8rem] text-ink-2">
              Delivered: {nf(t.delivered.units)} units to {nf(t.delivered.buyers)} buyers in {t.delivered.shipments.length} shipments.
            </p>
          </>
        )}
      </Loaded>
      <Loaded res={notices}>
        {n =>
          n.items.length === 0 ? (
            <Note>No buyer notices yet.</Note>
          ) : (
            <RTable head={['Order', 'Channel', 'Sent', 'Resent', 'Acknowledged', 'Status']} minW={560}>
              {n.items.map(x => (
                <tr key={`${x.userId}${x.orderNo}`}>
                  <RTd>{x.orderNo ?? '—'}</RTd>
                  <RTd>{humanize(x.channel)}</RTd>
                  <RTd>{dateText(x.sentAt, true)}</RTd>
                  <RTd>{x.resendCount}</RTd>
                  <RTd>{dateText(x.ackAt, true)}</RTd>
                  <RTd>
                    <QPill status={x.status} />
                  </RTd>
                </tr>
              ))}
            </RTable>
          )
        }
      </Loaded>
      {closing && r ? (
        <ReasonModal
          open
          title={`Close ${r.recallNo}`}
          label="Note"
          optional={r.notices.acknowledged >= r.notices.total}
          sub={r.notices.acknowledged < r.notices.total ? 'Some buyers have not acknowledged: a note is required.' : undefined}
          primary="Close recall"
          success="Recall closed"
          onClose={() => setClosing(false)}
          reload={reload}
          submit={(note, k) => R.closeRecall(r.id, {expectedVersion: r.version, note: note || undefined}, k)}
        />
      ) : null}
    </DetailModal>
  );
}

/* ── batch QA decisions ── */
function BatchDecisions() {
  const s = useQScope();
  const [batchId, setBatchId] = useState('');
  const [quarantine, setQuarantine] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const check = useLoad(sig => (batchId ? R.releaseCheck(batchId, {signal: sig}) : Promise.resolve(undefined)), [batchId]);
  const decisions = useLoad(sig => (batchId ? R.decisions(batchId, {signal: sig}) : Promise.resolve(undefined)), [batchId]);
  const reload = () => (check.retry(), decisions.retry());
  return (
    <>
      <div className="mb-3 flex justify-end">
        <Lookup placeholder="Batch ID" label="Batch ID" onSubmit={setBatchId} />
      </div>
      {!batchId ? (
        <Note>Enter a batch ID to see its release checklist and QA decisions.</Note>
      ) : (
        <>
          <Loaded res={check}>
            {c => (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[0.9rem] font-semibold">
                    {c.batchNo} {c.product ? `· ${c.product.name} (${c.product.sku})` : ''} <QPill status={c.state} />
                  </p>
                  {s.can(QK.hold) && c.state !== 'QUARANTINED' && c.state !== 'RECALLED' ? (
                    <button type="button" className={btn} onClick={() => setQuarantine(true)}>
                      Quarantine batch
                    </button>
                  ) : null}
                </div>
                {c.banner ? <Note tone="orange">{c.banner.text}</Note> : null}
                <RTable head={['Check', 'Detail', 'State']} minW={480}>
                  {c.checklist.map(i => (
                    <tr key={i.key}>
                      <RTd>{i.label}</RTd>
                      <RTd>{i.detail ?? '—'}</RTd>
                      <RTd>
                        <QPill status={i.state === 'REVIEWED' ? 'OK' : 'PENDING'} label={humanize(i.state)} />
                      </RTd>
                    </tr>
                  ))}
                </RTable>
                {c.blockers.length ? <Note tone="red">Release blocked: {c.blockers.join(' · ')}</Note> : <Note tone="green">Ready for an authorized QA release (global grant).</Note>}
                {quarantine ? (
                  <ReasonModal
                    open
                    title={`Quarantine ${c.batchNo}`}
                    label="Remarks"
                    primary="Quarantine"
                    tone="red"
                    success="Batch quarantine started in every warehouse"
                    onClose={() => setQuarantine(false)}
                    reload={reload}
                    submit={(remarks, k) => R.quarantineBatch(c.batchId, {remarks, expectedVersion: c.version}, k)}
                  />
                ) : null}
              </>
            )}
          </Loaded>
          <h3 className="mt-4 mb-2 text-[0.86rem] font-semibold">Decisions</h3>
          <Loaded res={decisions}>
            {ds =>
              ds.length === 0 ? (
                <Note>No decisions for this batch.</Note>
              ) : (
                <RTable head={['Decision', 'Kind', 'Decided', 'Progress', 'Status']}>
                  {ds.map(d => (
                    <tr key={d.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(d.id)}>
                      <RTd className="font-semibold">{d.decisionNo}</RTd>
                      <RTd>{humanize(d.kind)}</RTd>
                      <RTd>{dateText(d.decidedAt, true)}</RTd>
                      <RTd>{progress(d)}</RTd>
                      <RTd>
                        <QPill status={d.stuck ? 'FAILED' : d.status} label={d.stuck ? 'Stuck' : undefined} />
                      </RTd>
                    </tr>
                  ))}
                </RTable>
              )
            }
          </Loaded>
        </>
      )}
      {open ? <DecisionModal id={open} onClose={() => setOpen(null)} onChanged={reload} /> : null}
    </>
  );
}

const progress = (d: Decision) => (d.progress.total === null ? 'Planning…' : `${d.progress.done}/${d.progress.total}${d.progress.failed ? ` · ${d.progress.failed} failed` : ''}`);

function DecisionModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const res = useLoad(sig => R.decision(id, {signal: sig}), [id]);
  const s = useQScope();
  const w = useWrite();
  const d = res.data;
  const reload = () => (res.retry(), onChanged());
  return (
    <DetailModal
      open
      title={d ? `Decision ${d.decisionNo}` : 'Decision'}
      sub={d ? <QPill status={d.status} /> : null}
      onClose={onClose}
      actions={
        d && d.progress.failed > 0 && (d.kind === 'QUARANTINE' ? s.can(QK.hold) : false) ? (
          <button
            type="button"
            className={primary}
            disabled={w.busy}
            onClick={async () => {
              const r = await w.run(k => R.retryDecision(d.id, k), {
                success: 'Failed warehouses retried',
                reload,
              });
              if (r) reload();
            }}>
            Retry failed warehouses
          </button>
        ) : null
      }>
      <Loaded res={res}>
        {d => (
          <>
            <Facts
              rows={[
                ['Kind', humanize(d.kind)],
                ['Remarks', d.remarks],
                ['Decided', dateText(d.decidedAt, true)],
                ['Completed', dateText(d.completedAt, true)],
                ['Progress', progress(d)],
                ['Stuck', d.stuck ? 'Yes' : 'No'],
              ]}
            />
            <RTable head={['Warehouse', 'Status', 'Qty moved', 'Attempts', 'Last error']} minW={560}>
              {d.tasks.map(t => (
                <tr key={t.warehouseId}>
                  <RTd>{shortId(t.warehouseId)}</RTd>
                  <RTd>
                    <QPill status={t.status} />
                  </RTd>
                  <RTd>{nf(t.qtyMoved)}</RTd>
                  <RTd>{t.attempts}</RTd>
                  <RTd>{t.lastError ?? '—'}</RTd>
                </tr>
              ))}
            </RTable>
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}
