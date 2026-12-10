'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {AlertTriangle, Check, List, PackageCheck} from 'lucide-react';
import {orangeBtn, ProductCell, RefillCard, RefillHeader, RefillModal, RefillTabs, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

const ICON = {alert: AlertTriangle, list: List, check: Check, box: PackageCheck} as const;

export default function LowStockAlertsPage() {
  const router = useRouter();
  const res = useResource(refillRepository.data);
  const [open, setOpen] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const rows = d.items.filter(i => i.stock < i.minimum);

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Low Stock Alerts" subtitle="Stock Refill & Procurement · W4.06 · Client-aligned operational workflow" flow />
      <RefillTabs />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {d.alertKpis.map(k => {
          const Icon = ICON[k.icon as keyof typeof ICON];
          return (
            <div key={k.label} className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-5 shadow-card">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-ink">
                <Icon size={19} className={k.icon === 'alert' ? 'fill-ink text-surface' : undefined} />
              </span>
              <div>
                <p className="text-[0.76rem] text-ink-2">{k.label}</p>
                <p className="text-[1.45rem] leading-tight font-bold">{k.value}</p>
                <p className="mt-1 text-[0.72rem] font-medium text-green">{k.hint}</p>
              </div>
            </div>
          );
        })}
      </div>
      <RefillCard
        title="Low-stock refill recommendations"
        action={
          <button type="button" onClick={() => setOpen(true)} className={orangeBtn}>
            Create refill request
          </button>
        }>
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
                <SmallBtn arrow onClick={() => router.push(`/storage?q=${encodeURIComponent(r.batch)}`)}>
                  View batch
                </SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </RefillCard>
      <div className="flex flex-wrap justify-between gap-2 text-[0.68rem] text-ink-3">
        <span>FarmX Warehouse · 1280px source design · UX prototype / fictional sample data</span>
        <span>Vendor ASN · ERP prepaid · auto FEFO · Super Admin stock adjustments</span>
      </div>
      <RefillModal
        open={open}
        data={d}
        onClose={() => setOpen(false)}
        onDone={() => {
          setOpen(false);
          router.push('/in-stock/restock/requests');
        }}
      />
    </div>
  );
}
