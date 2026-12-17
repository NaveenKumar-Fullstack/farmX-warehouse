'use client';
/** 09 / 3 Quarantine & Expiry (D-77 W14, D-78 C49). Hold cancel and RELEASE dispositions are Super Admin: not shown. */
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {FieldModal} from '@/components/gate/FieldModal';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {qualityRepository as R, HOLD_REASONS, WRITE_OFF_REASONS, type HoldDetail, type ExpiryBucket, type ExpiryPosition, type WriteOff} from '@/repositories/quality.repository';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, nf, paise, dateText, humanize, btn, primary} from '../QualityFlow';
import {Timeline} from './SamplingScreen';
import {DetailModal, KeyList, Loaded, ReasonModal, Input, Select, MiniFilter, useKeyset, useWrite, errorsText, num, shortId} from './kit';

type View = 'holds' | 'expiry' | 'writeoffs';

export function QuarantineScreen() {
  const s = useQScope();
  const kpis = useLoad(sig => R.quarantineKpis(s.warehouseId, {signal: sig}), [s.warehouseId]);
  const [view, setView] = useState<View>('holds');
  const k = kpis.data;
  return (
    <GFPage cfg={QUALITY_FLOW} slug="quarantine" section="Quarantine & Expiry" sectionSub="View near-expiry, quarantined, recall and blocked lots by consignment.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Open holds" value={nf(k?.holds.open)} hint={`${nf(k?.holds.units)} units`} />
        <Kpi label="Investigations open" value={nf(k?.investigationsOpen)} hint={`${nf(k?.releasePending)} waiting for Super Admin release`} />
        <Kpi label="Near expiry (0–30 / 31–60 / 61–90)" value={k ? `${nf(k.nearExpiry['0-30'])} / ${nf(k.nearExpiry['31-60'])} / ${nf(k.nearExpiry['61-90'])}` : '—'} hint="Available units" />
        <Kpi label="Expired" value={nf(k?.expired.units)} hint={`${nf(k?.expired.batches)} batches · ${nf(k?.recallActive)} recalled · RTV ${nf(k?.rtvPending)} · disposal ${nf(k?.disposalPending)}`} />
      </div>
      <GFCard title="Held and near-expiry batches">
        <Tabs
          tabs={[
            {key: 'holds', label: 'Quality holds'},
            {key: 'expiry', label: 'Expiry'},
            {key: 'writeoffs', label: 'Write-offs'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'holds' ? <Holds onChanged={kpis.retry} /> : view === 'expiry' ? <Expiry onChanged={kpis.retry} /> : <WriteOffs onChanged={kpis.retry} />}
      </GFCard>
    </GFPage>
  );
}

function Kpi({label, value, hint}: {label: string; value: string; hint: string}) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <p className="text-[0.74rem] text-ink-2">{label}</p>
      <p className="mt-1 text-[1.4rem] font-bold">{value}</p>
      <p className="text-[0.7rem] text-ink-3">{hint}</p>
    </div>
  );
}

/* ── holds ── */
const HOLD_TABS = [
  {key: 'OPEN', label: 'Open'},
  {key: 'ACTIVE', label: 'On hold'},
  {key: 'UNDER_INVESTIGATION', label: 'Investigating'},
  {key: 'DISPOSITION_PENDING', label: 'Disposition pending'},
  {key: 'CLOSED', label: 'Closed'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;

function Holds({onChanged}: {onChanged: () => void}) {
  const s = useQScope();
  const [status, setStatus] = useState<string>('OPEN');
  const [reason, setReason] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const list = useKeyset(
    (cursor, signal) =>
      R.holds(
        {
          warehouseId: s.warehouseId,
          status,
          reasonCode: reason || undefined,
          q: term || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, status, reason, term],
  );
  const reload = () => (list.reload(), onChanged());
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs tabs={HOLD_TABS} value={status} onChange={setStatus} />
        <div className="flex flex-wrap gap-2">
          <MiniFilter label="Reason" value={reason} onChange={setReason} options={[{value: '', label: 'All reasons'}, ...HOLD_REASONS.map(r => ({value: r, label: humanize(r)}))]} />
          <Lookup placeholder="Hold no. (QH-…)" label="Search holds" onSubmit={setTerm} />
          {s.single && s.can(QK.hold) ? (
            <button type="button" className={primary} onClick={() => setCreate(true)}>
              Put on hold
            </button>
          ) : null}
        </div>
      </div>
      <KeyList res={list} empty="No holds.">
        {items => (
          <RTable head={['Hold', 'Product', 'Batch', 'Expiry', 'Qty', 'Reason', 'Source', 'Created', 'Status']}>
            {items.map(h => (
              <tr key={h.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(h.id)}>
                <RTd className="font-semibold">{h.holdNo}</RTd>
                <RTd>{h.product ? `${h.product.name} · ${h.product.sku}` : '—'}</RTd>
                <RTd>{h.batchNo ?? '—'}</RTd>
                <RTd>{dateText(h.expiryDate)}</RTd>
                <RTd>{nf(h.qty)}</RTd>
                <RTd>{humanize(h.reasonCode)}</RTd>
                <RTd>{humanize(h.source)}</RTd>
                <RTd>{dateText(h.createdAt)}</RTd>
                <RTd>
                  <QPill status={h.status} label={h.statusLabel} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <HoldModal id={open} onClose={() => setOpen(null)} onChanged={reload} /> : null}
      {create && s.warehouseId ? <CreateHold warehouseId={s.warehouseId} onClose={() => setCreate(false)} onDone={reload} /> : null}
    </>
  );
}

function CreateHold({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: () => void}) {
  const [batchId, setBatchId] = useState('');
  const [binId, setBinId] = useState('');
  const [qty, setQty] = useState('');
  const [reasonCode, setReasonCode] = useState<string>('DAMAGE');
  return (
    <ReasonModal
      open
      title="Put stock on quality hold"
      sub="Available units of the batch (or bin) move to QUARANTINED."
      label="Notes"
      primary="Create hold"
      success="Hold created"
      onClose={onClose}
      reload={onDone}
      submit={(notes, k) =>
        R.createHold(
          {
            warehouseId,
            batchId: batchId.trim(),
            binId: binId.trim() || null,
            qty: num(qty),
            reasonCode,
            notes,
          },
          k,
        )
      }>
      <Input label="Batch ID" value={batchId} onChange={setBatchId} required />
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label="Bin ID" value={binId} onChange={setBinId} placeholder="Whole batch if empty" />
        <Input label="Quantity" type="number" value={qty} onChange={setQty} placeholder="All available" />
        <Select label="Reason" value={reasonCode} onChange={setReasonCode} options={HOLD_REASONS.map(r => ({value: r, label: humanize(r)}))} />
      </div>
    </ReasonModal>
  );
}

function HoldModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.hold(id, {signal: sig}), [id]);
  const w = useWrite();
  const [act, setAct] = useState<'escalate' | 'disposition' | null>(null);
  const reload = () => (res.retry(), onChanged());
  const h = res.data;
  const H = h ? s.can(QK.hold) : false;
  const live = h && h.status !== 'CLOSED' && h.status !== 'CANCELLED';
  return (
    <DetailModal
      open
      wide
      title={h ? `Hold ${h.holdNo}` : 'Quality hold'}
      sub={h ? <QPill status={h.status} label={h.statusLabel} /> : null}
      onClose={onClose}
      actions={
        h && H ? (
          <>
            {live && !h.exceptionId ? (
              <button type="button" className={btn} onClick={() => setAct('escalate')}>
                Escalate
              </button>
            ) : null}
            {h.status === 'ACTIVE' ? (
              <button
                type="button"
                className={primary}
                disabled={w.busy}
                onClick={async () => {
                  const r = await w.run(k => R.startInvestigation(h.id, k), {
                    success: 'Investigation opened (see Exceptions & Investigation)',
                    reload,
                  });
                  if (r) reload();
                }}>
                Start investigation
              </button>
            ) : null}
            {h.status === 'DISPOSITION_PENDING' && !h.dispositionId && (h.dispositionType === 'RTV' || h.dispositionType === 'DISPOSAL') ? (
              <button type="button" className={primary} onClick={() => setAct('disposition')}>
                {h.dispositionType === 'RTV' ? 'Open return to vendor' : 'Open disposal write-off'}
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {h => (
          <>
            <Facts
              rows={[
                ['Product', h.product ? `${h.product.name} · ${h.product.sku}` : '—'],
                ['Batch', h.batch ? `${h.batch.batchNo} · exp ${dateText(h.batch.expiryDate)}` : '—'],
                ['Batch QA state', h.batch?.qualityState ? humanize(h.batch.qualityState) : '—'],
                ['Quantity', nf(h.qty)],
                ['Reason', humanize(h.reasonCode)],
                ['Source', `${humanize(h.source)}${h.sourceRef ? ` · ${shortId(h.sourceRef)}` : ''}`],
                ['Investigation', h.investigation ? `${h.investigation.qiNo} · ${h.investigation.statusLabel}` : '—'],
                ['Decision', h.dispositionType ? humanize(h.dispositionType) : '—'],
                ['Disposition document', h.dispositionId ? shortId(h.dispositionId) : '—'],
                ['Outcome', h.outcome ? humanize(h.outcome) : '—'],
                ['Created', `${dateText(h.createdAt, true)}${h.createdBy ? '' : ' · system'}`],
                ['Escalated', h.exceptionId ? 'Yes (exception raised)' : 'No'],
              ]}
            />
            <Note>{h.notes}</Note>
            {h.status === 'DISPOSITION_PENDING' && h.dispositionType === 'RELEASE' ? <Note tone="orange">QA decided RELEASE: a Super Admin applies the release (admin panel).</Note> : null}
            <Timeline
              rows={h.timeline.map(t => ({
                at: t.createdAt,
                text: humanize(t.action.replace(/^[a-z_]+\./, '')),
                note: t.reason,
              }))}
            />
            {act === 'escalate' ? (
              <ReasonModal
                open
                title={`Escalate ${h.holdNo}`}
                label="Note"
                primary="Escalate"
                success="Escalated as an exception"
                onClose={() => setAct(null)}
                reload={reload}
                submit={(note, k) => R.escalateHold(h.id, note, k)}
              />
            ) : null}
            {act === 'disposition' ? <HoldDisposition h={h} onClose={() => setAct(null)} reload={reload} /> : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

function HoldDisposition({h, onClose, reload}: {h: HoldDetail; onClose: () => void; reload: () => void}) {
  const disposal = h.dispositionType === 'DISPOSAL';
  const [reasonCode, setReasonCode] = useState<string>('DAMAGE');
  const [cost, setCost] = useState('');
  return (
    <ReasonModal
      open
      title={disposal ? `Disposal write-off · ${h.holdNo}` : `Return to vendor · ${h.holdNo}`}
      sub={disposal ? 'Creates a draft write-off (WO-) to submit for QA and Finance approval.' : 'Creates a vendor return (RTV-) handled in Returns → Vendor.'}
      primary="Create"
      success={disposal ? 'Write-off draft created' : 'Vendor return created'}
      onClose={onClose}
      reload={reload}
      submit={(reason, k) =>
        R.holdDisposition(
          h.id,
          {
            type: disposal ? 'DISPOSAL' : 'RTV',
            expectedVersion: h.version,
            reason,
            ...(disposal
              ? {
                  reasonCode,
                  unitCostPaise: cost ? Math.round(Number(cost) * 100) : undefined,
                }
              : {}),
          },
          k,
        )
      }>
      {disposal ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Write-off reason"
            value={reasonCode}
            onChange={setReasonCode}
            options={WRITE_OFF_REASONS.map(r => ({
              value: r,
              label: humanize(r),
            }))}
          />
          <Input label="Unit cost ₹ (only if no cost on record)" type="number" value={cost} onChange={setCost} />
        </div>
      ) : null}
    </ReasonModal>
  );
}

/* ── expiry ── */
function Expiry({onChanged}: {onChanged: () => void}) {
  const s = useQScope();
  const [bucket, setBucket] = useState<ExpiryBucket>('0-30');
  const [owner, setOwner] = useState('');
  const [term, setTerm] = useState('');
  const [disp, setDisp] = useState<ExpiryPosition | null>(null);
  const list = useKeyset(
    (cursor, signal) =>
      R.expiry(
        {
          warehouseId: s.warehouseId,
          bucket,
          ownerType: owner || undefined,
          q: term || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, bucket, owner, term],
  );
  const canDisposal = s.can(QK.hold);
  const canRtv = s.can(QK.debitNote);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          tabs={[
            {key: '0-30', label: '0–30 days'},
            {key: '31-60', label: '31–60 days'},
            {key: '61-90', label: '61–90 days'},
            {key: 'expired', label: 'Expired'},
          ]}
          value={bucket}
          onChange={setBucket}
        />
        <div className="flex gap-2">
          <MiniFilter
            label="Owner"
            value={owner}
            onChange={setOwner}
            options={[
              {value: '', label: 'All owners'},
              {value: 'FARMX', label: 'FarmX'},
              {value: 'SOR', label: 'SOR'},
              {value: 'JIT', label: 'JIT'},
            ]}
          />
          <Lookup placeholder="Product or batch" label="Search expiry" onSubmit={setTerm} />
        </div>
      </div>
      <KeyList res={list} empty="No stock in this bucket.">
        {items => (
          <RTable head={['Product', 'Batch', 'Owner', 'Expiry', 'Days', 'Action', 'Available', 'Expired', 'Damaged', 'On hand', '']} minW={980}>
            {items.map(p => (
              <tr key={p.positionId}>
                <RTd>
                  {p.product.name} <span className="text-ink-3">{p.product.sku}</span>
                </RTd>
                <RTd>{p.batch.batchNo}</RTd>
                <RTd>{p.ownerType}</RTd>
                <RTd>{p.expiryDate}</RTd>
                <RTd>{p.daysToExpiry}</RTd>
                <RTd>
                  <QPill status={p.ladder.tier === 'EXPIRED' ? 'EXPIRED' : p.ladder.tier === 'WATCH' ? 'ACKNOWLEDGED' : 'PENDING'} label={p.ladder.label} />
                </RTd>
                <RTd>{nf(p.available)}</RTd>
                <RTd>{nf(p.expired)}</RTd>
                <RTd>{nf(p.damaged)}</RTd>
                <RTd>{nf(p.onHand)}</RTd>
                <RTd>
                  {(p.expired > 0 || p.damaged > 0) && (canDisposal || (canRtv && p.rtvEligible)) ? (
                    <button type="button" className={btn} onClick={() => setDisp(p)}>
                      Dispose / RTV
                    </button>
                  ) : null}
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {disp ? <PositionDisposition p={disp} canDisposal={canDisposal} canRtv={canRtv && disp.rtvEligible} onClose={() => setDisp(null)} onDone={() => (list.reload(), onChanged())} /> : null}
    </>
  );
}

function PositionDisposition({p, canDisposal, canRtv, onClose, onDone}: {p: ExpiryPosition; canDisposal: boolean; canRtv: boolean; onClose: () => void; onDone: () => void}) {
  const [type, setType] = useState<'DISPOSAL' | 'RTV'>(canDisposal ? 'DISPOSAL' : 'RTV');
  const [fromStatus, setFromStatus] = useState<'EXPIRED' | 'DAMAGED'>(p.expired > 0 ? 'EXPIRED' : 'DAMAGED');
  const [qty, setQty] = useState('');
  const [reasonCode, setReasonCode] = useState<string>('EXPIRY');
  const [cost, setCost] = useState('');
  return (
    <ReasonModal
      open
      title={`${p.product.name} · ${p.batch.batchNo}`}
      sub="DISPOSAL creates a draft write-off; RTV creates a vendor return (Returns → Vendor)."
      primary="Create"
      success={type === 'DISPOSAL' ? 'Write-off draft created' : 'Vendor return created'}
      onClose={onClose}
      reload={onDone}
      submit={(reason, k) =>
        R.createDisposition(
          {
            type,
            warehouseId: p.warehouseId,
            batchId: p.batch.id,
            fromStatus,
            binId: p.binId,
            qty: num(qty),
            reason,
            ...(type === 'DISPOSAL'
              ? {
                  reasonCode,
                  unitCostPaise: cost ? Math.round(Number(cost) * 100) : undefined,
                }
              : {vendorId: p.vendorId ?? undefined}),
          },
          k,
        )
      }>
      <div className="grid gap-3 sm:grid-cols-3">
        <Select
          label="Type"
          value={type}
          onChange={v => setType(v as 'DISPOSAL' | 'RTV')}
          options={[...(canDisposal ? [{value: 'DISPOSAL', label: 'Disposal'}] : []), ...(canRtv ? [{value: 'RTV', label: 'Return to vendor'}] : [])]}
        />
        <Select
          label="From"
          value={fromStatus}
          onChange={v => setFromStatus(v as 'EXPIRED' | 'DAMAGED')}
          options={[...(p.expired > 0 ? [{value: 'EXPIRED', label: `Expired (${p.expired})`}] : []), ...(p.damaged > 0 ? [{value: 'DAMAGED', label: `Damaged (${p.damaged})`}] : [])]}
        />
        <Input label="Quantity" type="number" value={qty} onChange={setQty} placeholder="All free units" />
      </div>
      {type === 'DISPOSAL' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Write-off reason"
            value={reasonCode}
            onChange={setReasonCode}
            options={WRITE_OFF_REASONS.map(r => ({
              value: r,
              label: humanize(r),
            }))}
          />
          <Input label="Unit cost ₹ (only if no cost on record)" type="number" value={cost} onChange={setCost} />
        </div>
      ) : null}
    </ReasonModal>
  );
}

/* ── write-offs ── */
const WO_TABS = [
  {key: '', label: 'All'},
  {key: 'DRAFT', label: 'Draft'},
  {key: 'PENDING_QA', label: 'Waiting for QA'},
  {key: 'PENDING_FINANCE', label: 'Waiting for Finance'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'POSTED', label: 'Posted'},
  {key: 'REJECTED', label: 'Rejected'},
] as const;

function WriteOffs({onChanged}: {onChanged: () => void}) {
  const s = useQScope();
  const [status, setStatus] = useState<string>('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useKeyset((cursor, signal) => R.writeOffs({warehouseId: s.warehouseId, status: status || undefined, cursor}, {signal}), [s.warehouseId, status]);
  return (
    <>
      <Tabs tabs={WO_TABS} value={status} onChange={setStatus} />
      <KeyList res={list} empty="No write-offs.">
        {items => (
          <RTable head={['Write-off', 'Source', 'Reason', 'Qty', 'Value', 'Vendor-borne', 'Stage', 'Created']}>
            {items.map(w => (
              <tr key={w.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(w.id)}>
                <RTd className="font-semibold">{w.woNo}</RTd>
                <RTd>{humanize(w.source)}</RTd>
                <RTd>{humanize(w.reasonCode)}</RTd>
                <RTd>{nf(w.qty)}</RTd>
                <RTd>{paise(w.valuePaise)}</RTd>
                <RTd>{paise(w.vendorBornePaise)}</RTd>
                <RTd>
                  <QPill status={w.status} label={w.statusLabel} />
                </RTd>
                <RTd>{dateText(w.createdAt)}</RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <WriteOffModal id={open} onClose={() => setOpen(null)} onChanged={() => (list.reload(), onChanged())} /> : null}
    </>
  );
}

function WriteOffModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const s = useQScope();
  const res = useLoad(sig => R.writeOff(id, {signal: sig}), [id]);
  const w = useWrite();
  const [act, setAct] = useState<'cancel' | 'certificate' | null>(null);
  const reload = () => (res.retry(), onChanged());
  const d = res.data;
  const H = d ? s.can(QK.hold) : false;
  return (
    <DetailModal
      open
      wide
      title={d ? `Write-off ${d.woNo}` : 'Write-off'}
      sub={d ? <QPill status={d.status} label={d.statusLabel} /> : null}
      onClose={onClose}
      actions={
        d && H ? (
          <>
            {d.status === 'DRAFT' ? (
              <>
                <button type="button" className={btn} onClick={() => setAct('cancel')}>
                  Cancel draft
                </button>
                <button
                  type="button"
                  className={primary}
                  disabled={w.busy}
                  onClick={async () => {
                    const r = await w.run(k => R.submitWriteOff(d.id, d.version, k), {success: 'Submitted for QA approval', reload});
                    if (r) reload();
                  }}>
                  Submit for approval
                </button>
              </>
            ) : null}
            {d.status === 'APPROVED' ? (
              <button type="button" className={primary} onClick={() => setAct('certificate')}>
                Upload destruction certificate
              </button>
            ) : null}
          </>
        ) : null
      }>
      <Loaded res={res}>
        {d => (
          <>
            <WriteOffStages d={d} />
            <Facts
              rows={[
                ['Source', `${humanize(d.source)}${d.sourceId ? ` · ${shortId(d.sourceId)}` : ''}`],
                ['Reason', `${humanize(d.reasonCode)} · ${d.reason}`],
                ['Quantity', nf(d.qty)],
                ['Value', `${paise(d.valuePaise)}${d.manualCost ? ' (manual cost)' : ''}`],
                ['Borne by', `FarmX ${paise(d.farmxBornePaise)} · vendor ${paise(d.vendorBornePaise)}`],
                ['Approval tier', d.approvalTier === null ? '—' : `Tier ${d.approvalTier} (${d.requiredPermission ?? '—'})`],
                ['Certificate', d.certificateKey ? 'Uploaded' : '—'],
                ['Rejected / cancelled', d.rejectReason ?? d.cancelReason ?? '—'],
              ]}
            />
            <RTable head={['#', 'From', 'Owner', 'Qty', 'Unit cost', 'Basis', 'Value', 'Borne by']} minW={640}>
              {d.lines.map(l => (
                <tr key={l.lineNo}>
                  <RTd>{l.lineNo}</RTd>
                  <RTd>{humanize(l.fromStatus)}</RTd>
                  <RTd>{l.ownerType}</RTd>
                  <RTd>{nf(l.qty)}</RTd>
                  <RTd>{paise(l.unitCostPaise)}</RTd>
                  <RTd>{humanize(l.costBasis)}</RTd>
                  <RTd>{paise(l.valuePaise)}</RTd>
                  <RTd>{humanize(l.borneBy)}</RTd>
                </tr>
              ))}
            </RTable>
            {d.status === 'PENDING_QA' || d.status === 'PENDING_FINANCE' ? <Note>QA and Finance approvals happen in the admin panel.</Note> : null}
            {d.timeline ? (
              <Timeline
                rows={d.timeline.map(t => ({
                  at: t.createdAt,
                  text: humanize(t.action.replace(/^[a-z_]+\./, '')),
                  note: t.reason,
                }))}
              />
            ) : null}
            {act === 'cancel' ? (
              <ReasonModal
                open
                title={`Cancel ${d.woNo}`}
                primary="Cancel write-off"
                tone="red"
                success="Write-off cancelled"
                onClose={() => setAct(null)}
                reload={reload}
                submit={(reason, k) => R.cancelWriteOff(d.id, {expectedVersion: d.version, reason}, k)}
              />
            ) : null}
            {act === 'certificate' ? <CertificateUpload d={d} onClose={() => setAct(null)} reload={reload} /> : null}
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

/** Stage + who per step (the server does not expose submittedAt / postedBy / rejectedBy). */
function WriteOffStages({d}: {d: WriteOff}) {
  const steps: [string, boolean, string][] = [
    ['Draft', true, `${shortId(d.createdBy)} · ${dateText(d.createdAt)}`],
    ['Submitted', !!d.submittedBy, d.submittedBy ? shortId(d.submittedBy) : '—'],
    ['QA approved', !!d.qaBy, d.qaBy ? `${shortId(d.qaBy)} · ${dateText(d.qaAt)}` : '—'],
    ['Finance approved', !!d.financeBy, d.financeBy ? `${shortId(d.financeBy)} · ${dateText(d.financeAt)}` : '—'],
    ['Posted', !!d.postedAt, dateText(d.postedAt)],
  ];
  return (
    <ol className="grid gap-2 sm:grid-cols-5">
      {steps.map(([label, done, who]) => (
        <li key={label} className={`rounded-lg border px-2.5 py-2 text-[0.74rem] ${done ? 'border-green bg-green-soft' : 'border-line'}`}>
          <p className="font-semibold">{label}</p>
          <p className="text-ink-2">{who}</p>
        </li>
      ))}
    </ol>
  );
}

function CertificateUpload({d, onClose, reload}: {d: WriteOff; onClose: () => void; reload: () => void}) {
  const w = useWrite();
  const [file, setFile] = useState<File | null>(null);
  return (
    <FieldModal
      open
      title={`Destruction certificate · ${d.woNo}`}
      sub="Posting writes the stock off and raises vendor charges for vendor-borne lines."
      primary="Upload and post"
      busy={w.busy}
      disabled={!file}
      error={errorsText(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        if (!file) return;
        const r = await w.run(
          async k => {
            const {receipt} = await R.uploadDocument(file);
            return R.writeOffCertificate(d.id, {expectedVersion: d.version, receipt}, k);
          },
          {success: 'Write-off posted', reload},
        );
        if (r) {
          reload();
          onClose();
        }
      }}>
      <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className="text-[0.8rem]" aria-label="Certificate file" />
    </FieldModal>
  );
}
