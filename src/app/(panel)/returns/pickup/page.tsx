'use client';
import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {Truck} from 'lucide-react';
import {GFCard, GFModal, GFPage, GFSteps} from '@/components/flow/GuidedFlowKit';
import {MiniSelect, orangeBtn, RTable, RTd} from '@/components/refill/RefillKit';
import {RETURNS_FLOW, returnsHref, StageTag, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

function Pickup({d, reload}: {d: ReturnsData; reload: () => void}) {
  const router = useRouter();
  const want = useSearchParams().get('id');
  const list = d.returns.filter(r => r.stage === 'Requested' || r.stage === 'Pickup Scheduled' || r.stage === 'In Transit');
  const [sel, setSel] = useState(want && list.some(r => r.id === want) ? want : (list.find(r => r.stage === 'Requested')?.id ?? list[0]?.id ?? ''));
  const cur = list.find(r => r.id === sel);
  const [open, setOpen] = useState(false);
  const [slot, setSlot] = useState(d.pickupSlots[0]!);
  const [busy, setBusy] = useState(false);
  const done = (r: {stage: string}) => (r.stage === 'Requested' ? 1 : r.stage === 'Pickup Scheduled' ? 2 : 3);

  const confirm = async () => {
    if (!cur) return;
    setBusy(true);
    try {
      await returnsRepository.schedulePickup(cur.id, slot);
      toast.success('Reverse pickup scheduled', `${cur.id} · ${cur.courier} · ${slot}`);
      setOpen(false);
      reload();
    } catch (e) {
      toast.error('Could not schedule pickup', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const canSchedule = cur && (cur.stage === 'Requested' || cur.stage === 'Pickup Scheduled');

  return (
    <GFPage cfg={RETURNS_FLOW} slug="pickup" section="RTO & Reverse Pickup" sectionSub="RTO shipments come back with the courier; customer returns get a reverse pickup booked against the original AWB." sectionSmall>
      <GFCard title="Reverse logistics timeline" action={cur ? <StageTag stage={cur.stage} /> : null}>
        <GFSteps steps={d.timeline} />
        {cur ? (
          <p className="mt-3 text-[0.76rem] text-ink-2">
            <b className="text-ink">{cur.id}</b> · {cur.customer} · {cur.product} · {cur.qty} {cur.unit} — step {done(cur)} of {d.timeline.length}
            {cur.pickupSlot ? ` · slot ${cur.pickupSlot}` : ''}
          </p>
        ) : null}
        <button type="button" disabled={!canSchedule} onClick={() => setOpen(true)} className={cn(orangeBtn, 'mt-4')}>
          <Truck size={14} /> {cur?.stage === 'Pickup Scheduled' ? 'Reschedule pickup' : 'Schedule reverse pickup'}
        </button>
      </GFCard>
      <GFCard title="RTO & reverse pickups">
        <RTable head={['Return ID', 'Type', 'Customer / PIN', 'Product', 'Courier', 'Pickup slot', 'Status', '']} minW={940}>
          {list.map(r => (
            <tr key={r.id} className={cn(r.id === sel && 'bg-orange-soft/40')}>
              <RTd className="font-semibold whitespace-nowrap">{r.id}</RTd>
              <RTd className="whitespace-nowrap">{r.type}</RTd>
              <RTd>
                {r.customer}
                <p className="text-[0.66rem] text-ink-3">PIN {r.pin}</p>
              </RTd>
              <RTd>
                {r.emoji} {r.product}
              </RTd>
              <RTd>{r.courier}</RTd>
              <RTd className="whitespace-nowrap">{r.pickupSlot ?? '—'}</RTd>
              <RTd>
                <StageTag stage={r.stage} />
              </RTd>
              <RTd>
                {r.stage === 'In Transit' ? (
                  <button type="button" onClick={() => router.push(returnsHref('receiving', r.id))} className="text-[0.76rem] font-semibold text-brand hover:underline">
                    Receive →
                  </button>
                ) : (
                  <button type="button" onClick={() => setSel(r.id)} className="text-[0.76rem] font-semibold text-brand hover:underline">
                    Select
                  </button>
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={open && !!cur}
        title="Reverse Pickup"
        busy={busy}
        confirmLabel="Confirm pickup"
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        rows={cur ? [['Return', cur.id], ['Customer / PIN', `${cur.customer} · ${cur.pin}`], ['Item', `${cur.product} · ${cur.qty} ${cur.unit}`], ['Courier', cur.courier], ['Return AWB', cur.awb]] : []}>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[0.88rem]">
          <span>Pickup slot</span>
          <MiniSelect label="Pickup slot" value={slot} options={d.pickupSlots} onChange={setSlot} className="w-[240px]" />
        </div>
      </GFModal>
    </GFPage>
  );
}

export default function ReversePickupPage() {
  return (
    <Suspense>
      <WithReturns>{(d, reload) => <Pickup d={d} reload={reload} />}</WithReturns>
    </Suspense>
  );
}
