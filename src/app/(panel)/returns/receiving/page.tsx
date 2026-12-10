'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {ScanLine} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, ProductCell, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {RETURNS_FLOW, returnsHref, StageTag, StatusTag, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

function Receiving({d, reload}: {d: ReturnsData; reload: () => void}) {
  const want = useSearchParams().get('id');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const list = d.returns.filter(r => r.stage === 'Pickup Scheduled' || r.stage === 'In Transit' || r.stage === 'Received');
  const hint = d.returns.find(r => r.id === want) ?? list.find(r => r.stage === 'In Transit');

  const scan = async () => {
    setBusy(true);
    try {
      const r = await returnsRepository.receive(code);
      toast.success('Return received', `${r.awb} · ${r.received} ${r.unit} ${r.product} · ${r.condition}`);
      setLast(r.id);
      setCode('');
      reload();
    } catch (e) {
      toast.error('Scan not matched', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={RETURNS_FLOW} slug="receiving" section="Return Receiving" sectionSub="Scan the return AWB or the FarmX return QR at the inbound dock; quantity and condition are captured against the original order." sectionSmall>
      <GFCard title="Returned item scan">
        <form
          onSubmit={e => {
            e.preventDefault();
            void scan();
          }}
          className="flex flex-wrap items-center gap-3">
          <label className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 shadow-card focus-within:border-brand">
            <ScanLine size={16} className="shrink-0 text-brand" />
            <span className="sr-only">Scan return AWB / return QR</span>
            <input value={code} onChange={e => setCode(e.target.value)} placeholder="Scan return AWB / return QR (press Enter)" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" autoFocus />
          </label>
          <button type="submit" disabled={busy} className={orangeBtn}>
            {busy ? 'Matching…' : 'Receive'}
          </button>
        </form>
        {hint && hint.stage === 'In Transit' ? (
          <p className="mt-2 text-[0.72rem] text-ink-3">
            Expected next: {hint.awb} / {hint.qr} ({hint.id})
          </p>
        ) : null}
      </GFCard>
      <GFCard title="Received items">
        <RTable head={['Product', 'Return AWB', 'Return ID', 'Qty expected', 'Qty received', 'Condition', 'Status', 'Action']} minW={980}>
          {list.map(r => (
            <tr key={r.id} className={cn((r.id === last || r.id === want) && 'bg-orange-soft/40')}>
              <RTd>
                <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd className="whitespace-nowrap">
                {r.awb}
                <p className="text-[0.66rem] text-ink-3">{r.qr}</p>
              </RTd>
              <RTd className="whitespace-nowrap">{r.id}</RTd>
              <RTd>
                {r.qty} {r.unit}
              </RTd>
              <RTd className={cn('font-semibold', r.received >= r.qty ? 'text-green' : 'text-ink-3')}>{r.received}</RTd>
              <RTd>
                <StatusTag s={r.condition} />
              </RTd>
              <RTd>
                <StageTag stage={r.stage} />
              </RTd>
              <RTd>
                {r.stage === 'Received' ? (
                  <SmallBtn href={returnsHref('qc', r.id)} arrow>
                    Start QC
                  </SmallBtn>
                ) : (
                  <SmallBtn
                    onClick={() => {
                      setCode(r.awb);
                    }}>
                    Use AWB
                  </SmallBtn>
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}

export default function ReturnReceivingPage() {
  return (
    <Suspense>
      <WithReturns>{(d, reload) => <Receiving d={d} reload={reload} />}</WithReturns>
    </Suspense>
  );
}
