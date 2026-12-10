'use client';
import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {QrCode, ScanLine} from 'lucide-react';
import {FlowCard, flowHref, FlowPage, GuidedModal} from '@/components/fulfilment/FlowKit';
import {orangeBtn} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import {toast} from '@/store';

function Fefo() {
  const router = useRouter();
  const want = useSearchParams().get('order');
  const res = useResource(fulfilmentFlowRepository.data);
  const [code, setCode] = useState('');
  const [scanned, setScanned] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const o = d.orders.find(x => x.id === want) ?? d.orders[0]!;

  const scan = () => {
    const v = code.trim().toUpperCase();
    if (!v) return toast.error('Scan or type a QR / barcode');
    const hit = [o.batch, o.pallet, o.sku, o.location, o.id].find(x => x.toUpperCase() === v || x.toUpperCase().replace(/\s/g, '') === v.replace(/\s/g, ''));
    if (!hit) return toast.error('Code does not match this allocation', `Expected ${o.batch}, ${o.pallet} or ${o.location}`);
    setScanned(hit);
    setCode('');
    toast.success('Scan matched', hit);
  };
  const confirm = async () => {
    setBusy(true);
    try {
      await fulfilmentFlowRepository.assignPicker(o.id);
      toast.success('Assigned to picker', `${o.id} · ${o.staff} · ${o.pallet}`);
      router.push(flowHref('tasks'));
    } finally {
      setBusy(false);
    }
  };
  const rows: [string, string][] = [
    ['Selected batch', o.batch],
    ['Expiry', o.expiry],
    ['Selected pallet', o.pallet],
    ['Location', o.location],
    ['Reason', 'Earliest valid expiry with available stock'],
  ];

  return (
    <FlowPage slug="fefo" section="Automatic FEFO Allocation" sectionSub="There is no manual batch-selection screen. System selects the earliest eligible expiry pallet." sectionSmall>
      <FlowCard title="System-assigned pallet and location">
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="mt-2 text-[1.2rem] font-bold">{o.id}</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg border border-line bg-[#fff7f0] text-[1.1rem] shadow-card dark:bg-muted" aria-hidden>
                {o.emoji}
              </span>
              <div>
                <p className="text-[0.84rem] font-semibold">{o.product}</p>
                <p className="text-[0.68rem] text-ink-3">{o.sku}</p>
              </div>
            </div>
            <dl className="mt-2">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5 text-[0.84rem]">
                  <dt>{k}</dt>
                  <dd className="text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
            <button type="button" onClick={() => setOpen(true)} className={`${orangeBtn} mt-4`}>
              Assign to picker
            </button>
          </div>
          <div className="space-y-4">
            <p className="rounded-xl border border-green/25 bg-green-soft/60 px-4 py-3 text-[0.74rem] leading-relaxed text-[#128a5c] dark:text-green">System checks batch, expiry, available quantity and release location. Quarantined, expired or held batches are excluded.</p>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-muted/40 p-2.5 shadow-card">
              <QrCode size={22} className="text-brand" />
              <p className="flex-1 text-[0.8rem] font-semibold">Scan product, ASN or location QR</p>
              <input
                value={code}
                onChange={e => setCode(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && scan()}
                placeholder="Scan or type QR / barcode"
                className="h-10 w-[170px] rounded-lg border border-line bg-surface px-2.5 text-[0.8rem] outline-none focus:border-brand"
              />
              <button type="button" onClick={scan} className={`${orangeBtn} h-10 flex-col gap-0 px-3 text-[0.7rem]`}>
                <ScanLine size={13} />
                Scan
              </button>
            </div>
            {scanned ? <p className="text-[0.76rem] text-green">✓ Scanned {scanned}</p> : null}
          </div>
        </div>
      </FlowCard>
      <GuidedModal
        open={open}
        title="Assign to Picker"
        busy={busy}
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        rows={[
          ['Reference', o.id],
          ['Picker', o.staff],
          ['Pallet / location', `${o.pallet} · ${o.location}`],
          ['Scanned reference', scanned || 'Not scanned'],
        ]}
      />
    </FlowPage>
  );
}

export default function StockFefoAllocationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Fefo />
    </Suspense>
  );
}
