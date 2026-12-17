'use client';
/**
 * 09 / 5 Exceptions & Investigation (D-77 W14 QI investigations shared with W10 excursions, W15 exception list).
 * Investigations: edit / submit / cancel with quality.hold_create; decide with a GLOBAL quality.deviation_close
 * (maker ≠ checker, the server answers 403 SOD_VIOLATION otherwise). Exceptions: read-only list here.
 */
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {qualityRepository as R, type Investigation} from '@/repositories/quality.repository';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, nf, dateText, humanize, btn, primary} from '../QualityFlow';
import {Timeline} from './SamplingScreen';
import {DetailModal, KeyList, Loaded, ReasonModal, Input, Select, MiniFilter, useKeyset, useWrite, errorsText, shortId} from './kit';

export function ExceptionsScreen() {
  const [view, setView] = useState<'investigations' | 'exceptions'>('investigations');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="exceptions" section="Exceptions & Investigation" sectionSub="Capture QA evidence, vendor response, reason, and authorized disposition.">
      <GFCard title="Quality exceptions">
        <Tabs
          tabs={[
            {key: 'investigations', label: 'QA investigations'},
            {key: 'exceptions', label: 'Exceptions'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'investigations' ? <Investigations /> : <Exceptions />}
      </GFCard>
    </GFPage>
  );
}

const QI_TABS = [
  {key: '', label: 'All'},
  {key: 'OPEN', label: 'Open'},
  {key: 'SUBMITTED', label: 'Waiting for QA'},
  {key: 'DECIDED', label: 'Decided'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;

function Investigations() {
  const s = useQScope();
  const [status, setStatus] = useState<string>('OPEN');
  const [source, setSource] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useKeyset(
    (cursor, signal) =>
      R.investigations(
        {
          warehouseId: s.warehouseId,
          status: status || undefined,
          source: source || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, status, source],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={QI_TABS} value={status} onChange={setStatus} />
        <MiniFilter
          label="Source"
          value={source}
          onChange={setSource}
          options={[
            {value: '', label: 'All sources'},
            ...['HOLD', 'EXCURSION', 'RETURN', 'COA'].map(v => ({
              value: v,
              label: humanize(v),
            })),
          ]}
        />
      </div>
      <KeyList res={list} empty="No investigations.">
        {items => (
          <RTable head={['Investigation', 'Source', 'Checklist', 'Opened', 'Decision', 'Status']}>
            {items.map(i => (
              <tr key={i.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(i.id)}>
                <RTd className="font-semibold">{i.qiNo}</RTd>
                <RTd>{humanize(i.source)}</RTd>
                <RTd>
                  {i.checklist.filter(c => c.done).length}/{i.checklist.length}
                </RTd>
                <RTd>{dateText(i.openedAt)}</RTd>
                <RTd>{i.decision ? humanize(i.decision) : '—'}</RTd>
                <RTd>
                  <QPill status={i.status} label={i.statusLabel} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <InvestigationModal id={open} onClose={() => setOpen(null)} onChanged={list.reload} /> : null}
    </>
  );
}

function InvestigationModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.investigation(id, {signal: sig}), [id]);
  const w = useWrite();
  const [act, setAct] = useState<'edit' | 'cancel' | 'decide' | null>(null);
  const reload = () => (res.retry(), onChanged());
  const i = res.data;
  const H = i ? s.can(QK.hold) : false;
  return (
    <DetailModal
      open
      wide
      title={i ? `Investigation ${i.qiNo}` : 'Investigation'}
      sub={i ? <QPill status={i.status} label={i.statusLabel} /> : null}
      onClose={onClose}
      actions={
        i ? (
          <>
            {H && i.status === 'OPEN' ? (
              <button type="button" className={btn} onClick={() => setAct('edit')}>
                Edit checklist & findings
              </button>
            ) : null}
            {H && (i.status === 'OPEN' || i.status === 'SUBMITTED') ? (
              <button type="button" className={btn} onClick={() => setAct('cancel')}>
                Cancel
              </button>
            ) : null}
            {H && i.status === 'OPEN' ? (
              <button
                type="button"
                className={primary}
                disabled={w.busy}
                onClick={async () => {
                  const r = await w.run(k => R.submitInvestigation(i.id, i.version, k), {success: 'Sent for the QA decision', reload});
                  if (r) reload();
                }}>
                Submit for QA decision
              </button>
            ) : null}
            {i.status === 'SUBMITTED' && s.canGlobal(QK.qa) ? (
              <button type="button" className={primary} onClick={() => setAct('decide')}>
                Decide
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {i => (
          <>
            <Facts
              rows={[
                ['Source', `${humanize(i.source)} · ${shortId(i.sourceId)}`],
                ['Batch', i.batchId ? shortId(i.batchId) : '—'],
                ['Opened', dateText(i.openedAt, true)],
                ['Submitted', dateText(i.submittedAt, true)],
                ['Decision', i.decision ? `${humanize(i.decision)} · ${i.decisionNote ?? ''}` : '—'],
                ['Decided', dateText(i.decidedAt, true)],
                ['Root cause', i.rootCause ?? '—'],
                ['Evidence files', String(i.evidenceKeys.length)],
              ]}
            />
            <ul className="space-y-1 text-[0.8rem]">
              {i.checklist.map(c => (
                <li key={c.key}>
                  {c.done ? '☑' : '☐'} {c.label}
                  {c.note ? <span className="text-ink-2"> · {c.note}</span> : null}
                </li>
              ))}
            </ul>
            <Note>{i.findings ?? 'No findings yet.'}</Note>
            {i.decision ? <Note tone="blue">Next step: the linked holds move to {humanize(i.decision)} (Quarantine & Expiry).</Note> : null}
            {i.timeline ? (
              <Timeline
                rows={i.timeline.map(t => ({
                  at: t.createdAt,
                  text: humanize(t.action.replace(/^[a-z_]+\./, '')),
                  note: t.reason,
                }))}
              />
            ) : null}
            {act === 'edit' ? <EditInvestigation i={i} onClose={() => setAct(null)} reload={reload} /> : null}
            {act === 'cancel' ? (
              <ReasonModal
                open
                title={`Cancel ${i.qiNo}`}
                primary="Cancel investigation"
                tone="red"
                success="Investigation cancelled"
                onClose={() => setAct(null)}
                reload={reload}
                submit={(reason, k) => R.cancelInvestigation(i.id, {expectedVersion: i.version, reason}, k)}
              />
            ) : null}
            {act === 'decide' ? <Decide i={i} onClose={() => setAct(null)} reload={reload} /> : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function EditInvestigation({i, onClose, reload}: {i: Investigation; onClose: () => void; reload: () => void}) {
  const w = useWrite();
  const [checklist, setChecklist] = useState(i.checklist);
  const [findings, setFindings] = useState(i.findings ?? '');
  const [rootCause, setRootCause] = useState(i.rootCause ?? '');
  return (
    <FieldModal
      open
      title={`Edit ${i.qiNo}`}
      primary="Save"
      busy={w.busy}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          k =>
            R.patchInvestigation(
              i.id,
              {
                expectedVersion: i.version,
                checklist,
                findings,
                rootCause: rootCause || null,
              },
              k,
            ),
          {success: 'Investigation saved', reload},
        );
        if (r) {
          reload();
          onClose();
        }
      }}>
      <div className="space-y-1.5">
        {checklist.map((c, idx) => (
          <label key={c.key} className="flex items-center gap-2 text-[0.86rem]">
            <input type="checkbox" checked={c.done} onChange={e => setChecklist(l => l.map((x, j) => (j === idx ? {...x, done: e.target.checked} : x)))} />
            {c.label}
          </label>
        ))}
      </div>
      <FlowField label="Findings">
        <textarea value={findings} onChange={e => setFindings(e.target.value)} rows={4} maxLength={2000} className={`${fieldCls} py-2`} />
      </FlowField>
      <Input label="Root cause" value={rootCause} onChange={setRootCause} />
    </FieldModal>
  );
}

function Decide({i, onClose, reload}: {i: Investigation; onClose: () => void; reload: () => void}) {
  const [decision, setDecision] = useState<'RELEASE' | 'RTV' | 'DISPOSAL'>('RTV');
  return (
    <ReasonModal
      open
      title={`QA decision · ${i.qiNo}`}
      sub="The opener and the submitter cannot decide (segregation of duties)."
      label="Note"
      primary="Record decision"
      success="Decision recorded"
      onClose={onClose}
      reload={reload}
      submit={(note, k) => R.decideInvestigation(i.id, {expectedVersion: i.version, decision, note}, k)}>
      <Select
        label="Decision"
        value={decision}
        onChange={v => setDecision(v as typeof decision)}
        options={[
          {value: 'RTV', label: 'Return to vendor'},
          {value: 'DISPOSAL', label: 'Dispose'},
          {value: 'RELEASE', label: 'Release (applied by a Super Admin)'},
        ]}
      />
    </ReasonModal>
  );
}

/* ── exceptions (read) ── */
function Exceptions() {
  const s = useQScope();
  const [type, setType] = useState('QUALITY');
  const [severity, setSeverity] = useState('');
  const [term, setTerm] = useState('');
  const list = useKeyset(
    (cursor, signal) =>
      R.exceptions(
        {
          warehouseId: s.warehouseId,
          type: type || undefined,
          severity: severity || undefined,
          q: term || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, type, severity, term],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <MiniFilter
          label="Type"
          value={type}
          onChange={setType}
          options={[{value: 'all', label: 'All types'}, ...['QUALITY', 'TEMPERATURE', 'DAMAGE', 'BIN_TEMPERATURE', 'RETURN', 'COMPLIANCE'].map(v => ({value: v, label: humanize(v)}))]}
        />
        <MiniFilter
          label="Severity"
          value={severity}
          onChange={setSeverity}
          options={[
            {value: '', label: 'All severities'},
            ...['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map(v => ({
              value: v,
              label: humanize(v),
            })),
          ]}
        />
        <Lookup placeholder="Exception or order no." label="Search exceptions" onSubmit={setTerm} />
      </div>
      <KeyList res={list} empty="No open exceptions.">
        {items => (
          <RTable head={['Exception', 'Type', 'Title', 'Product', 'Qty', 'Severity', 'SLA', 'Status']}>
            {items.map(e => (
              <tr key={e.id}>
                <RTd className="font-semibold">{e.exNo}</RTd>
                <RTd>{e.typeLabel}</RTd>
                <RTd>{e.title}</RTd>
                <RTd>{e.productName ? `${e.productName}${e.sku ? ` · ${e.sku}` : ''}` : '—'}</RTd>
                <RTd>{nf(e.impactedQty)}</RTd>
                <RTd>
                  <QPill status={e.severity === 'CRITICAL' || e.severity === 'HIGH' ? 'CRITICAL' : 'PENDING'} label={humanize(e.severity)} />
                </RTd>
                <RTd>{e.slaDueAt ? `${dateText(e.slaDueAt, true)}${e.overdue ? ' · overdue' : ''}` : '—'}</RTd>
                <RTd>
                  <QPill status={e.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      <p className="mt-2 text-[0.72rem] text-ink-3">Exception handling (assign, resolve) is done in Order Fulfilment → Exceptions.</p>
    </>
  );
}
