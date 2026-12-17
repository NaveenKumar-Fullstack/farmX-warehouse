'use client';
import {Suspense, useState} from 'react';
import {Truck} from 'lucide-react';
import {GFCard, GFPage, GFSteps} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {FieldModal, fieldCls, FlowField} from '@/components/gate/FieldModal';
import {useWrite} from '@/components/dashboard/useWrite';
import {CaseSummary, dateText, fe, History, JOURNEY, ListState, ReasonModal, RETURNS_FLOW, returnsHref, RK, StatusTag, stepOf, today, useReturns, useRtScope, useSelected, WithReturn} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {returnsRepository as repo, type ReturnDetail} from '@/repositories/returns.repository';

type Dialog = 'schedule' | 'failed' | 'cancel' | null;

function Actions({r, reload, reloadList}: {r: ReturnDetail; reload: () => void; reloadList: () => void}) {
  const {can} = useRtScope();
  const w = useWrite();
  const [dlg, setDlg] = useState<Dialog>(null);
  const [date, setDate] = useState(r.pickup.date ?? today());
  const [driverId, setDriverId] = useState(r.pickup.driverId ?? '');
  const [vehicleId, setVehicleId] = useState(r.pickup.vehicleId ?? '');
  const manage = can(RK.manage);
  const plan = r.status === 'EXPECTED' || r.status === 'PICKUP_SCHEDULED';
  const scheduled = r.status === 'PICKUP_SCHEDULED';
  const after = () => (setDlg(null), reload(), reloadList());
  const both = () => (reload(), reloadList());

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        {manage && plan && r.type === 'CUSTOMER_RETURN' ? (
          <button type="button" disabled={w.busy} onClick={() => setDlg('schedule')} className={orangeBtn}>
            <Truck size={14} /> {scheduled ? 'Reschedule pickup' : 'Schedule reverse pickup'}
          </button>
        ) : null}
        {manage && scheduled ? (
          <>
            <button
              type="button"
              disabled={w.busy}
              onClick={async () => {
                if (
                  await w.run(k => repo.pickedUp(r.id, r.version, k), {
                    success: 'Marked picked up',
                    reload: both,
                  })
                )
                  both();
              }}
              className={cn(orangeBtn, 'bg-none bg-green')}>
              Mark picked up
            </button>
            <SmallBtn onClick={() => setDlg('failed')}>Pickup failed</SmallBtn>
          </>
        ) : null}
        {manage && plan ? <SmallBtn onClick={() => setDlg('cancel')}>Cancel return</SmallBtn> : null}
        {r.status === 'PICKED_UP' ? (
          <SmallBtn href={returnsHref('receiving', r.id)} arrow>
            Receive at dock
          </SmallBtn>
        ) : null}
      </div>
      {r.pickup.failReason ? <p className="mt-2 text-[0.74rem] text-red">Last attempt failed: {r.pickup.failReason}</p> : null}

      <FieldModal
        open={dlg === 'schedule'}
        title={scheduled ? 'Reschedule reverse pickup' : 'Schedule reverse pickup'}
        sub={`${r.returnNo} · ${r.shipmentNo}`}
        primary="Confirm pickup"
        busy={w.busy}
        disabled={!date}
        onClose={() => setDlg(null)}
        onPrimary={async () => {
          const res = await w.run(
            k =>
              repo.schedulePickup(
                r.id,
                {
                  expectedVersion: r.version,
                  pickupDate: date,
                  driverId: driverId.trim() || null,
                  vehicleId: vehicleId.trim() || null,
                },
                k,
              ),
            {success: 'Reverse pickup scheduled', reload: both},
          );
          if (res) after();
        }}>
        <FlowField label="Pickup date" required>
          <input type="date" value={date} min={today()} onChange={e => setDate(e.target.value)} className={fieldCls} />
          {fe(w.fieldErrors, 'pickupDate') ? <p className="mt-1 text-[0.72rem] text-red">{fe(w.fieldErrors, 'pickupDate')}</p> : null}
        </FlowField>
        <FlowField label="Driver id (optional, an ACTIVE fleet driver)">
          <input value={driverId} onChange={e => setDriverId(e.target.value)} className={fieldCls} placeholder="UUID" />
          {fe(w.fieldErrors, 'driverId') ? <p className="mt-1 text-[0.72rem] text-red">{fe(w.fieldErrors, 'driverId')}</p> : null}
        </FlowField>
        <FlowField label="Vehicle id (optional, an ACTIVE fleet vehicle)">
          <input value={vehicleId} onChange={e => setVehicleId(e.target.value)} className={fieldCls} placeholder="UUID" />
          {fe(w.fieldErrors, 'vehicleId') ? <p className="mt-1 text-[0.72rem] text-red">{fe(w.fieldErrors, 'vehicleId')}</p> : null}
        </FlowField>
      </FieldModal>
      <ReasonModal
        open={dlg === 'failed'}
        title="Pickup failed"
        sub="The return goes back to Expected and the attempt is counted."
        primary="Record failure"
        busy={w.busy}
        error={fe(w.fieldErrors, 'reason')}
        onClose={() => setDlg(null)}
        onSubmit={async reason => {
          if (
            await w.run(k => repo.pickupFailed(r.id, r.version, reason, k), {
              success: 'Pickup failure recorded',
              reload: both,
            })
          )
            after();
        }}
      />
      <ReasonModal
        open={dlg === 'cancel'}
        title="Cancel return"
        sub="Only before pickup. The order return in order-service follows."
        primary="Cancel return"
        tone="red"
        busy={w.busy}
        error={fe(w.fieldErrors, 'reason')}
        onClose={() => setDlg(null)}
        onSubmit={async reason => {
          if (
            await w.run(k => repo.cancel(r.id, r.version, reason, k), {
              success: 'Return cancelled',
              reload: both,
            })
          )
            after();
        }}
      />
    </>
  );
}

function Pickup() {
  const {warehouseId} = useRtScope();
  const list = useReturns({
    warehouseId,
    status: 'EXPECTED,PICKUP_SCHEDULED,PICKED_UP',
  });
  const [sel, setSel] = useSelected(list.items);

  return (
    <GFPage cfg={RETURNS_FLOW} slug="pickup" section="RTO & Reverse Pickup" sectionSub="Customer returns get a reverse pickup booked; RTOs come back with the courier and arrive already received." sectionSmall>
      <WithReturn id={sel}>
        {(r, reload) => (
          <>
            <GFCard title="Reverse logistics timeline" action={<StatusTag s={r.status} label={r.statusLabel} />}>
              <GFSteps steps={JOURNEY.map((s, i) => (i + 1 <= stepOf(r.status) ? `✓ ${s}` : s))} />
              <div className="mt-4">
                <CaseSummary r={r} />
              </div>
              <Actions key={`${r.id}:${r.version}`} r={r} reload={reload} reloadList={list.reload} />
            </GFCard>
            <GFCard title="History">
              <History rows={r.history} />
            </GFCard>
          </>
        )}
      </WithReturn>
      <GFCard title="Pickups to plan and returns in transit">
        <ListState list={list} empty="No returns waiting for pickup.">
          <RTable head={['Return', 'Type', 'Shipment', 'Product', 'Pickup date', 'Units', 'Status', '']} minW={940}>
            {list.items.map(r => (
              <tr key={r.id} className={cn(r.id === sel && 'bg-orange-soft/40')}>
                <RTd className="font-semibold whitespace-nowrap">{r.returnNo}</RTd>
                <RTd className="whitespace-nowrap">{r.type === 'RTO' ? 'RTO' : 'Customer return'}</RTd>
                <RTd className="whitespace-nowrap">{r.shipmentNo}</RTd>
                <RTd>{r.productSummary ?? '—'}</RTd>
                <RTd className="whitespace-nowrap">{r.pickupDate ? dateText(r.pickupDate) : '—'}</RTd>
                <RTd>{r.units}</RTd>
                <RTd>
                  <StatusTag s={r.status} label={r.statusLabel} />
                </RTd>
                <RTd>
                  <button type="button" onClick={() => setSel(r.id)} className="text-[0.76rem] font-semibold text-brand hover:underline">
                    Select
                  </button>
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>
    </GFPage>
  );
}

export default function ReversePickupPage() {
  return (
    <Suspense>
      <Pickup />
    </Suspense>
  );
}
