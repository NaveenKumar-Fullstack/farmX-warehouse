'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {ProductCell, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {inr, RETURNS_FLOW, StatusTag, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import type {ReturnCase} from '@/mocks/returns.mock';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

function Vendor({d, reload}: {d: ReturnsData; reload: () => void}) {
  const want = useSearchParams().get('id');
  const list = d.returns.filter((r): r is ReturnCase & {rtv: NonNullable<ReturnCase['rtv']>} => !!r.rtv);
  const [view, setView] = useState<string | null>(null);
  const cur = list.find(r => r.id === view);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!cur) return;
    setBusy(true);
    try {
      const r = await returnsRepository.createRtv(cur.id);
      toast.success('RTV created', `${r.rtv?.id} · ${r.received} ${r.unit} ${r.product} → ${r.vendor}`);
      setView(null);
      reload();
    } catch (e) {
      toast.error('Could not create RTV', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={RETURNS_FLOW} slug="vendor" section="Return to Vendor" sectionSub="Defective, near-expiry or cold-chain-breached returns go back to the supplier against the original batch with a vendor debit note." sectionSmall>
      <GFCard title="Vendor return candidates">
        <RTable head={['Product', 'Batch', 'Vendor', 'Qty', 'Reason / condition', 'Debit value', 'RTV', 'Action']} minW={980}>
          {list.map(r => (
            <tr key={r.id} className={cn(r.id === want && 'bg-orange-soft/40')}>
              <RTd>
                <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd className="whitespace-nowrap">
                {r.batch}
                <p className="text-[0.66rem] text-ink-3">{r.id}</p>
              </RTd>
              <RTd>{r.vendor}</RTd>
              <RTd className="whitespace-nowrap">
                {r.received} {r.unit}
              </RTd>
              <RTd className="max-w-[200px]">
                {r.reason}
                <p className="text-[0.66rem] text-ink-3">{r.condition}</p>
              </RTd>
              <RTd className="font-semibold whitespace-nowrap">{inr(r.value)}</RTd>
              <RTd>
                <StatusTag s={r.rtv.status} />
                {r.rtv.id ? <p className="mt-1 text-[0.66rem] text-ink-3">{r.rtv.id}</p> : null}
              </RTd>
              <RTd>{r.rtv.status === 'Candidate' ? <SmallBtn onClick={() => setView(r.id)}>Create RTV</SmallBtn> : <span className="text-[0.74rem] text-ink-3">—</span>}</RTd>
            </tr>
          ))}
        </RTable>
        {!list.length ? <p className="py-6 text-center text-[0.84rem] text-ink-2">No vendor return candidates. Choose “Return to vendor” in Return Disposition.</p> : null}
      </GFCard>
      <GFModal
        open={!!cur}
        title="Return to Vendor"
        busy={busy}
        confirmLabel="Create RTV"
        onClose={() => setView(null)}
        onConfirm={confirm}
        rows={cur ? [['Vendor', cur.vendor], ['Item', `${cur.product} · ${cur.sku}`], ['Batch', cur.batch], ['Quantity', `${cur.received} ${cur.unit}`], ['Reason', cur.reason], ['Debit note value', inr(cur.value)]] : []}
      />
    </GFPage>
  );
}

export default function ReturnToVendorPage() {
  return (
    <Suspense>
      <WithReturns>{(d, reload) => <Vendor d={d} reload={reload} />}</WithReturns>
    </Suspense>
  );
}
