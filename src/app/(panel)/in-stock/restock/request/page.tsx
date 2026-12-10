'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {LayoutGrid} from 'lucide-react';
import {MiniSelect, orangeBtn, ProductCell, RefillCard, RefillForm, RefillModal, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

function CreateRefillRequest() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(refillRepository.data);
  // The Figma shows this screen with the request dialog already open.
  const [open, setOpen] = useState(true);
  const [range, setRange] = useState('Today');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const sku = params.get('sku') ?? undefined;
  const done = () => router.push('/in-stock/restock/requests');
  const rows = d.items.filter(i => i.stock < i.minimum);

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[0.7rem] text-ink-3">
        <span>FarmX / Warehouse Manager /</span>
        <Link href="/in-stock/restock" className="font-semibold text-brand">
          Stock Refill &amp; Procurement
        </Link>
        <span className="ml-6">/ Create Refill Request</span>
        <span className="ml-auto">W4.08</span>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">Create Refill Request</h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">Stock Refill &amp; Procurement · W4.08 · Client-aligned operational workflow</p>
        </div>
        <MiniSelect label="Date range" value={range} options={['Today', 'This week', 'This month']} onChange={setRange} className="w-[114px]" />
        <Link href="/in-stock/restock" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand">
          Screen Flow <LayoutGrid size={13} />
        </Link>
      </div>
      <div>
        <h2 className="text-[1.4rem] font-bold tracking-tight">Create Stock Refill Request</h2>
        <p className="mt-2 text-[0.7rem] text-ink-3">Request based on auto-configured minimum stock logic; manager cannot place or approve PO.</p>
      </div>
      <RefillCard title="Warehouse Manager refill form">
        <RefillForm data={d} initialSku={sku} onDone={done} />
      </RefillCard>
      <RefillCard title="Low-stock refill recommendations">
        <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']}>
          {rows.map(r => (
            <tr key={r.sku}>
              <RTd>
                <ProductCell name={r.name} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd>
                <p>{r.brand}</p>
                <p className="text-[0.72rem] text-ink-3">
                  {r.batch} · {r.expiry}
                </p>
              </RTd>
              <RTd>{r.location}</RTd>
              <RTd>
                <b>{r.stock}</b> {r.unit}
              </RTd>
              <RTd>
                <Tag>{r.movement}</Tag>
              </RTd>
              <RTd>
                <SmallBtn arrow href={`/storage?q=${encodeURIComponent(r.batch)}`}>
                  View batch
                </SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </RefillCard>
      <div className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <Link href="/in-stock/restock/monthly" className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-6 text-[0.86rem] font-semibold shadow-card hover:border-brand">
          ← Previous: Monthly Restock List
        </Link>
        <div className="flex-1 text-center">
          <p className="text-[0.9rem] font-bold">04 / 7</p>
          <p className="text-[0.7rem] text-ink-3">W4.08 · Stock Refill &amp; Procurement</p>
        </div>
        <Link href="/in-stock/restock/planning" className={cn(orangeBtn, 'px-7')}>
          Next: Stock Planning Dashboard →
        </Link>
      </div>
      <RefillModal open={open} data={d} sku={sku} onClose={() => setOpen(false)} onDone={done} />
    </div>
  );
}

export default function CreateRefillRequestPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CreateRefillRequest />
    </Suspense>
  );
}
