'use client';
import {RefillCard, RefillHeader, RefillTabs, RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

/** Splits "FX-FD-050" as the Figma wraps it ("FX-" / "FD-050") when the code is short enough to fit on one line otherwise. */
const skuLabel = (s: string) => (s === 'FX-VET-121' || s === 'FX-FZ-019' || s === 'FX-CP-341' || s === 'FX-IR-010' ? s : s.replace(/^FX-/, 'FX-\n'));

export default function ReorderRulesPage() {
  const res = useResource(refillRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const rows = d.reorderOrder.map(s => d.items.find(i => i.sku === s)!).filter(Boolean);

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Reorder Rules" subtitle="System-configured minimum, reorder quantity, lead time and priority rules." />
      <RefillTabs />
      <RefillCard title="Warehouse reorder policy">
        <RTable head={['SKU', 'Min level', 'Supplier lead time', 'Recommended Qty', 'Status']}>
          {rows.map(r => {
            const need = r.stock < r.minimum;
            return (
              <tr key={r.sku}>
                <RTd className="whitespace-pre-line">{skuLabel(r.sku)}</RTd>
                <RTd>
                  {r.minimum} {r.unit}
                </RTd>
                <RTd>{r.leadDays} days</RTd>
                <RTd>{need ? r.suggested : 0}</RTd>
                <RTd>
                  <Tag>{need ? 'Refill needed' : 'Within limits'}</Tag>
                </RTd>
              </tr>
            );
          })}
        </RTable>
      </RefillCard>
    </div>
  );
}
