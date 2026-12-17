'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {dtText, EntryPicker, EntryStepBar, entryHref, firstError, human, kgText, useEntryParam} from '@/components/gate/entries/EntryKit';
import {Banner, DetailRows, GateHeader, GateTabs, Panel} from '@/components/inbound/InboundParts';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {Button} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {gateEntriesRepository as repo, type EntryView, type GatePass} from '@/repositories/gate-entries.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const PATH = '/gate/pass';
const head = <GateHeader code="W5.07" title="Gate Pass" subtitle="Issue the gate passes, hand the cleared vehicle over to receiving and record the exit." />;

/** Figma W5.07 "Gate Pass". */
export default function GatePassPage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <PassRoute />
    </Suspense>
  );
}

function PassRoute() {
  const id = useEntryParam();
  return (
    <div className="space-y-5">
      {head}
      <GateTabs />
      {id ? <Passes id={id} /> : <EntryPicker path={PATH} tabs={['AT_GATE', 'CLEARED']} title="Pick a vehicle" hint="Approved vehicles get an inward pass; weighed-out vehicles an outward pass." />}
      <ScanPanel />
    </div>
  );
}

type Dialog = {kind: 'reissue'; pass: GatePass} | {kind: 'unloaded' | 'outward'} | null;

function Passes({id}: {id: string}) {
  const can = useCan();
  const res = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const ps = useLoad(sig => repo.passes(id, {signal: sig}), [id]);
  const rc = useLoad(sig => repo.receipts(id, {signal: sig}), [id]);
  const hw = useWrite();
  const xw = useWrite();
  const [dialog, setDialog] = useState<Dialog>(null);
  const e = res.data;
  const p = ps.data;
  if ((res.status === 'error' && !e) || (ps.status === 'error' && !p)) return <ApiErrorState error={res.error ?? ps.error} onRetry={() => (res.retry(), ps.retry())} />;
  if (!e || !p) return <PageSkeleton />;
  const reload = () => (res.retry(), ps.retry(), rc.retry());
  const left: [string, string][] = [
    ['Vehicle number', e.vehicleDisplay],
    ['Driver', e.driver.name],
    ['Mobile', e.driver.mobile ?? '—'],
    ['Entry time', dtText(e.arrivedAt)],
    ['Gross weight', kgText(e.weights.grossKg)],
    ['Assigned bay', e.bay.code ?? '—'],
  ];
  const right: [string, string][] = [
    ['Shipment', e.shipmentNo || '—'],
    ['Gate entry', e.entryNo],
    ['Receiving ref.', e.receiving.rcvNo ?? '—'],
    ['Declared cargo', kgText(e.load?.declaredKg)],
    ['Net cargo', kgText(e.weights.netKg)],
    ['Status', e.statusLabel],
  ];

  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />

      <Panel className="rise">
        {p.banner ? (
          <Banner tone="green" title={p.banner.title}>
            {p.banner.text}
          </Banner>
        ) : e.status === 'REJECTED' ? (
          <Banner tone="red" title="Vehicle turned away">
            {e.rejection?.reason ?? ''} · issue the outward pass so it can leave.
          </Banner>
        ) : (
          <Banner tone="amber" title="Gate entry not approved yet" action={<Button size="sm" href={entryHref('/gate/approval', id)}>Go to approval</Button>}>
            Finish document verification and approval before the inward pass is issued.
          </Banner>
        )}
      </Panel>

      {p.items.length === 0 ? (
        <Panel className="rise opacity-60">
          <p className="text-[0.9rem] font-semibold tracking-wide text-green uppercase">FarmX / Inward gate pass</p>
          <h2 className="mt-1 text-[1.6rem] font-bold">Not issued yet</h2>
          <div className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-2 md:pr-[4%]">
            <DetailRows rows={left} />
            <DetailRows rows={right} />
          </div>
        </Panel>
      ) : (
        p.items.map(pass => <PassCard key={pass.id} pass={pass} e={e} left={left} right={right} canReissue={can('gate.approve') && pass.status === 'ISSUED' && ((pass.type === 'INWARD' && e.status === 'APPROVED') || (pass.type === 'OUTWARD' && e.status === 'PASS_OUT'))} onReissue={() => setDialog({kind: 'reissue', pass})} />)
      )}

      <Panel className="rise">
        <h2 className="text-[1.25rem] font-semibold">Receiving handover &amp; exit</h2>
        <p className="mt-0.5 text-[0.9rem] text-ink-2">Receiving uses the pass and shipment reference to begin unloading; the truck leaves on the outward pass.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {p.chips.map(c => (
            <span key={c.key} className={cn('rounded-md px-3 py-1.5 text-[0.82rem] font-semibold', c.state === 'DONE' ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber')}>
              {c.label}
            </span>
          ))}
        </div>
        {(rc.data ?? []).length ? (
          <p className="mt-3 text-[0.86rem] text-ink-2">
            Goods receipts: {(rc.data ?? []).map(r => `${r.cnNo}${r.finalForGate ? ' (final)' : ''}`).join(', ')}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-3">
          {e.status === 'APPROVED' && can('gate.operate') ? (
            <Button loading={hw.busy} onClick={() => hw.run(k => repo.handover(id, k), {success: 'Handed over to receiving', reload}).then(r => r && (reload(), r.handover.receivingReference && toast.info('Receiving reference', `${r.handover.receivingReference} · ${r.handover.nextStep}`)))}>
              Hand over to receiving
            </Button>
          ) : null}
          {e.status === 'UNLOADING' && can('gate.operate') ? <Button onClick={() => setDialog({kind: 'unloaded'})}>Mark unloading complete</Button> : null}
          {e.status === 'UNLOADED' ? (
            <Button href={entryHref('/gate/weighbridge', id)} variant="outline">
              Capture empty tare →
            </Button>
          ) : null}
          {(e.status === 'WEIGHED_OUT' || e.status === 'REJECTED') && can('gate.operate') ? <Button onClick={() => setDialog({kind: 'outward'})}>Issue outward pass</Button> : null}
          {e.status === 'PASS_OUT' && can('gate.operate') ? (
            <Button loading={xw.busy} onClick={() => xw.run(k => repo.exit(id, k), {success: 'Gate exit recorded', reload}).then(r => r && (reload(), toast.info(r.exit.finalStatus, `${r.exit.vehicle} · ${r.exit.outwardPass ?? '—'}`)))}>
              Confirm exit
            </Button>
          ) : null}
          {e.status === 'UNLOADING' ? (
            <Button variant="outline" href="/receiving">
              Open receiving
            </Button>
          ) : null}
        </div>
        {firstError(hw.fieldErrors) || firstError(xw.fieldErrors) ? <p className="mt-2 text-[0.84rem] text-red">{firstError(hw.fieldErrors) ?? firstError(xw.fieldErrors)}</p> : null}
      </Panel>

      <div className="flex flex-wrap justify-end gap-6 px-2">
        <Link href={entryHref('/gate/entry', id)} className="text-[0.95rem] font-semibold hover:text-brand">
          View entry details
        </Link>
        <Link href={PATH} className="text-[0.95rem] font-semibold hover:text-brand">
          Change vehicle
        </Link>
        <Link href="/gate" className="text-[0.95rem] font-semibold hover:text-brand">
          Gate dashboard
        </Link>
      </div>

      {dialog?.kind === 'reissue' ? <ReissueDialog pass={dialog.pass} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog?.kind === 'unloaded' ? <UnloadedDialog e={e} linked={(rc.data ?? []).length} onClose={() => setDialog(null)} onDone={reload} /> : null}
      {dialog?.kind === 'outward' ? <OutwardDialog e={e} onClose={() => setDialog(null)} onDone={reload} /> : null}
    </>
  );
}

function PassCard({pass, e, left, right, canReissue, onReissue}: {pass: GatePass; e: EntryView; left: [string, string][]; right: [string, string][]; canReissue: boolean; onReissue: () => void}) {
  const [busy, setBusy] = useState<'pdf' | 'print' | null>(null);
  const file = async (mode: 'pdf' | 'print') => {
    setBusy(mode);
    try {
      const f = await repo.passPdf(pass.passNo);
      if (mode === 'pdf' || f.kind === 'url') saveFile(f, `${pass.passNo}.pdf`);
      else {
        const url = URL.createObjectURL(f.blob);
        if (!window.open(url, '_blank', 'noopener')) toast.error('Pop-up blocked', 'Allow pop-ups to print the gate pass.');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (x) {
      toast.error('Gate pass not available', errorMessage(x));
    } finally {
      setBusy(null);
    }
  };
  const chip = pass.display.chip;
  return (
    <Panel className={cn('rise', pass.status === 'VOID' && 'opacity-60')}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[0.9rem] font-semibold tracking-wide text-green uppercase">FarmX / {pass.title}</p>
          <h2 className="mt-1 text-[clamp(1.6rem,3vw,2.1rem)] leading-tight font-bold tracking-tight">{pass.passNo}</h2>
          <p className="mt-1 text-[0.95rem] text-ink-2">
            Issued {dtText(pass.issuedAt)} · valid until {dtText(pass.expiresAt)}
            {pass.usedAt ? ` · used ${dtText(pass.usedAt)}` : ''}
            {pass.voidReason ? ` · ${pass.voidReason}` : ''}
          </p>
        </div>
        <span className={cn('mt-6 rounded-md px-2 py-1 text-[0.8rem] font-bold tracking-wide', chip === 'APPROVED' || chip === 'USED' ? 'bg-green-soft text-green' : chip === 'REJECTED' || chip === 'VOID' ? 'bg-red-soft text-red' : 'bg-amber-soft text-amber')}>{chip}</span>
      </div>
      <div className="mt-4 grid gap-x-6 gap-y-3 md:grid-cols-2 md:pr-[4%]">
        <DetailRows rows={left} />
        <DetailRows rows={right} />
      </div>
      {pass.status === 'ISSUED' ? (
        <div className="mt-4">
          <Banner tone="green" title="Gate pass QR">
            The PDF carries the signed QR; scan it at the {pass.type === 'INWARD' ? 'receiving desk' : 'exit gate'} ({e.vehicleDisplay}).
          </Banner>
        </div>
      ) : null}
      <div className="mt-4 grid gap-3 sm:ml-auto sm:max-w-[620px] sm:grid-cols-3">
        <Button variant="soft" className="!bg-surface-2 !text-ink" loading={busy === 'print'} disabled={busy !== null} onClick={() => file('print')}>
          Print gate pass
        </Button>
        <Button variant="soft" className="!bg-surface-2 !text-ink" loading={busy === 'pdf'} disabled={busy !== null} onClick={() => file('pdf')}>
          Download PDF
        </Button>
        {canReissue ? (
          <Button variant="outline" onClick={onReissue}>
            Reissue pass
          </Button>
        ) : null}
      </div>
    </Panel>
  );
}

function ReissueDialog({pass, onClose, onDone}: {pass: GatePass; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  const go = () => w.run(k => repo.reissuePass(pass.passNo, reason.trim(), k), {success: 'New gate pass issued', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title={`Reissue ${pass.passNo}`} sub="The old pass is voided and a new one is issued with the same details." primary="Reissue" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={reason.trim().length < 5}>
      <FlowField label="Reason" required>
        <input value={reason} onChange={x => setReason(x.target.value)} maxLength={500} placeholder="Expired, damaged… (5+ characters)" className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

function UnloadedDialog({e, linked, onClose, onDone}: {e: EntryView; linked: number; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  const go = () => w.run(k => repo.unloaded(e.id, reason.trim() || null, k), {success: 'Unloading complete · capture the empty tare next', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Unloading complete" sub={linked ? `${linked} goods receipt(s) linked.` : 'No goods receipt (CN) is linked yet: record why.'} primary="Mark unloaded" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={!linked && reason.trim().length < 5}>
      <FlowField label="Reason" required={!linked}>
        <input value={reason} onChange={x => setReason(x.target.value)} maxLength={500} placeholder={linked ? 'Optional' : 'Why there is no goods receipt (5+ characters)'} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

function OutwardDialog({e, onClose, onDone}: {e: EntryView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const rejected = e.status === 'REJECTED';
  const [empty, setEmpty] = useState(false);
  const [remarks, setRemarks] = useState('');
  const go = () => w.run(k => repo.outwardPass(e.id, {emptyTruckVerified: rejected ? undefined : empty, remarks: remarks.trim() || null}, k), {success: 'Outward gate pass issued', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Outward gate pass" sub={`${e.vehicleDisplay} · net cargo ${kgText(e.weights.netKg)}`} primary="Issue outward pass" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={!rejected && !empty}>
      {rejected ? (
        <p className="text-[0.9rem] text-ink-2">The truck was turned away and leaves loaded{e.weights.exitCheckResult ? ` (exit check: ${human(e.weights.exitCheckResult)})` : ''}.</p>
      ) : (
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={empty} onChange={x => setEmpty(x.target.checked)} /> Truck checked empty
        </label>
      )}
      <FlowField label="Remarks">
        <input value={remarks} onChange={x => setRemarks(x.target.value)} maxLength={500} className={fieldCls} aria-label="Remarks" />
      </FlowField>
    </FieldModal>
  );
}

/** POST gate/passes/scan: GP-IN -> handover, GP-OUT -> exit. */
function ScanPanel() {
  const can = useCan();
  const w = useWrite();
  const [token, setToken] = useState('');
  if (!can('gate.operate')) return null;
  return (
    <Panel className="rise">
      <h2 className="text-[1.1rem] font-semibold">Scan a gate pass</h2>
      <p className="mt-0.5 text-[0.86rem] text-ink-2">Scan or paste the pass QR: an inward pass hands the truck over to receiving, an outward pass records the exit.</p>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={x => {
          x.preventDefault();
          if (!token.trim()) return;
          void w.run(k => repo.scanPass(token.trim(), k)).then(r => {
            if (!r) return;
            setToken('');
            toast.success(r.action === 'HANDOVER' ? 'Handed over to receiving' : 'Gate exit recorded', `${r.passNo} · ${r.entry.vehicleDisplay}`);
          });
        }}>
        <input value={token} onChange={x => setToken(x.target.value)} maxLength={1024} placeholder="QR token" aria-label="QR token" className="h-11 min-w-[260px] flex-1 rounded-lg border border-line bg-surface px-3 font-mono text-[0.88rem]" />
        <Button type="submit" loading={w.busy}>
          Scan
        </Button>
      </form>
    </Panel>
  );
}
