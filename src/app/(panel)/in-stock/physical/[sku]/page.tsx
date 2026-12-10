'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, ArrowRight, Box, Download, FileText, Layers, MapPin, ScanLine, ShieldCheck, Square, BarChart3} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {InvBtn, InvHeader, Pill} from '@/components/inventory/InvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';

const iconBtn = 'grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:border-brand hover:text-brand';
const card = 'rounded-[18px] border border-line bg-surface shadow-card';

function Row({k, v, className}: {k: ReactNode; v: ReactNode; className?: string}) {
  return (
    <div className={cn('flex items-center justify-between gap-4 border-b border-line py-4 text-[0.9rem] last:border-0', className)}>
      <span className="text-ink-2">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </div>
  );
}

function CardHead({icon, title, action}: {icon: ReactNode; title: string; action?: ReactNode}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-brand">{icon}</span>
      <h2 className="flex-1 text-[1.05rem] font-semibold">{title}</h2>
      {action}
    </div>
  );
}

export default function PhysicalStockDetailPage() {
  const {sku} = useParams<{sku: string}>();
  const res = useResource(() => inventoryStockRepository.physicalItem(sku), [sku]);
  const d = res.data;
  const [qcOpen, setQcOpen] = useState(false);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const variance = d.physical - d.accounting;
  const pct = ((variance / d.accounting) * 100).toFixed(2);
  const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : fmt(n));
  const download = () => {
    downloadCsv(`physical-stock-${d.sku}.csv`, [
      ['Field', 'Value'],
      ['SKU', d.sku],
      ['Item', d.name],
      ['Physical stock', `${d.physical} ${d.uom}`],
      ['Accounting stock', `${d.accounting} ${d.uom}`],
      ['Variance', `${variance} ${d.uom}`],
      ...d.breakdown.map(b => [b.label, `${b.value} ${d.uom}`]),
      ['Location', `${d.location.warehouse} / ${d.location.zone} / ${d.location.aisle} / ${d.location.rack} / ${d.location.bin}`],
      ...d.batches.map(b => [`Batch ${b.batch}`, `${b.qty} ${d.uom} · exp ${b.expiry}`]),
    ]);
    toast.success('Downloaded', `Stock detail for ${d.sku} saved as CSV.`);
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Physical Stock', href: '/in-stock/physical'}, {label: 'Physical Stock Detail'}]}
        title="03.03 Physical Stock Detail"
        subtitle={
          <>
            Item-wise physical stock, location, batch and count information.{' '}
            <span className="text-ink-3">
              · {d.name} ({d.sku})
            </span>
          </>
        }
        actions={
          <>
            <Link href="/in-stock/cycle-count/scan" aria-label="Scan & count" className={iconBtn}>
              <ScanLine size={17} />
            </Link>
            <button type="button" onClick={download} aria-label="Download stock detail" className={iconBtn}>
              <Download size={17} />
            </button>
            <InvBtn variant="outline-orange" href="/in-stock/adjustment">
              <ArrowLeftRight size={16} /> Adjust Stock
            </InvBtn>
            <InvBtn variant="orange" href="/in-stock/cycle-count">
              <Square size={14} fill="currentColor" /> Start Count
            </InvBtn>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,0.55fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <section className="grid place-content-center rounded-[18px] border border-[#fde1cc] bg-[linear-gradient(160deg,#fff1e4,#fffaf5)] p-5 text-center shadow-card md:col-span-2 xl:col-span-1 dark:border-line dark:bg-[linear-gradient(160deg,#2a1a10,var(--surface))]">
          <p className="text-[0.95rem] font-semibold">Total Physical Stock</p>
          <p className="mt-3 flex items-center justify-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand">
              <Box size={20} />
            </span>
            <span className="text-[2rem] font-bold tracking-tight">{fmt(d.physical)}</span>
            <span className="self-end pb-1.5 text-ink-2">{d.uom}</span>
          </p>
        </section>
        <section className={cn(card, 'px-4')}>
          <Row k="Accounting Stock" v={`${fmt(d.accounting)} ${d.uom}`} />
          <Row k="Variance" v={<span className={variance < 0 ? 'text-red' : 'text-green'}>{`${signed(variance)} ${d.uom}`}</span>} />
          <Row k="Variance %" v={<span className={variance < 0 ? 'text-red' : 'text-green'}>{`${variance > 0 ? '+' : ''}${pct}%`}</span>} />
        </section>
        <section className={cn(card, 'px-4')}>
          <Row k="Stock Status" v={<Pill tone={d.status === 'In Stock' ? 'green' : d.status === 'Blocked' ? 'red' : 'amber'} dot>{d.status}</Pill>} />
          <Row k="Reorder Level" v={`${fmt(d.reorder)} ${d.uom}`} />
          <Row k="Max Capacity" v={`${fmt(d.maxCapacity)} ${d.uom}`} />
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.8fr)]">
        <section className={cn(card, 'p-5')}>
          <CardHead icon={<Layers size={18} />} title="Stock Breakdown (Physical)" />
          <div className="mt-5 flex flex-wrap items-center gap-6">
            <ColorDonut parts={d.breakdown} center={fmt(d.physical)} sub={d.uom} size={124} thickness={20} />
            <ul className="min-w-[140px] flex-1 space-y-3.5 text-[0.86rem]">
              {d.breakdown.map(b => (
                <li key={b.label} className="flex items-center gap-2.5">
                  <span className="size-2.5 rounded-full" style={{background: b.color}} />
                  <span className="flex-1 text-ink-2">{b.label}</span>
                  <b className="text-right">
                    {fmt(b.value)} {d.uom}
                  </b>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={cn(card, 'p-5')}>
          <CardHead icon={<MapPin size={18} />} title="Warehouse Location" />
          <div className="mt-3 flex flex-wrap gap-4">
            <div className="min-w-[200px] flex-1 text-[0.86rem]">
              {[
                ['Warehouse', d.location.warehouse],
                ['Zone', d.location.zone],
                ['Aisle', d.location.aisle],
                ['Rack', d.location.rack],
                ['Bin', d.location.bin],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-2">
                  <span className="text-ink-2">{k}</span>
                  <span className="max-w-[130px] text-right font-semibold">{v}</span>
                </div>
              ))}
            </div>
            <Link href="/in-stock/locations" aria-label="Open storage locations" className="relative block h-[150px] w-full overflow-hidden rounded-xl bg-[linear-gradient(160deg,#fde7d3,#f6efe8)] sm:w-[175px] dark:bg-surface-2">
              <AssetImage name="forklift" sizes="180px" className="absolute inset-0 h-full w-full object-contain p-3" />
              <span className="absolute top-3 right-3 rounded-md bg-[#ffb21a] px-1.5 py-0.5 text-[0.7rem] font-bold text-[#3b2300]">{d.location.aisle}</span>
              <span className="absolute right-2 bottom-2 left-12 rounded-lg bg-surface/95 px-2 py-1 shadow-pop">
                <span className="flex items-center gap-1.5 text-[0.74rem] font-bold">
                  <span className="size-2 rounded-full bg-orange" /> {d.location.rack}
                </span>
                <span className="block pl-3.5 text-[0.66rem] text-ink-3">{d.location.bin.replace(', ', ' / ')}</span>
              </span>
            </Link>
          </div>
        </section>

        <section className={cn(card, 'p-5 lg:col-span-2 xl:col-span-1')}>
          <CardHead icon={<ShieldCheck size={18} />} title="QC Information" />
          <div className="mt-3 text-[0.86rem]">
            <div className="flex justify-between py-2">
              <span className="text-ink-2">QC Status</span>
              <Pill tone={d.qc.status === 'Approved' ? 'green' : d.qc.status === 'Rejected' ? 'red' : 'amber'}>{d.qc.status}</Pill>
            </div>
            {[
              ['QC Ref. No.', d.qc.ref],
              ['QC Date', d.qc.date],
              ['Sample Result', d.qc.result],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-2">
                <span className="text-ink-2">{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <InvBtn variant="outline-orange" className="mt-4 w-full" onClick={() => setQcOpen(true)}>
            <FileText size={15} /> View QC Report
          </InvBtn>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className={cn(card, 'p-5')}>
          <CardHead
            icon={<Layers size={18} />}
            title={`Batch References (${d.batches.length})`}
            action={
              <Link href="/in-stock/batch" className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline">
                View All <ArrowRight size={13} />
              </Link>
            }
          />
          <div className="thin-scroll mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[0.86rem]">
              <thead className="text-[0.8rem] text-ink-2">
                <tr className="border-b border-line">
                  <th className="py-3 font-medium">Batch No.</th>
                  <th className="py-3 font-medium">Mfg. Date</th>
                  <th className="py-3 font-medium">Expiry Date</th>
                  <th className="py-3 text-right font-medium">Qty ({d.uom})</th>
                  <th className="py-3 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
                {d.batches.map(b => (
                  <tr key={b.batch}>
                    <td className="py-3.5 font-semibold">
                      <Link href={`/in-stock/batch/${encodeURIComponent(b.batch)}`} className="hover:text-brand">{b.batch}</Link>
                    </td>
                    <td className="py-3.5 text-ink-2">{b.mfg}</td>
                    <td className="py-3.5 text-ink-2">{b.expiry}</td>
                    <td className="py-3.5 text-right font-semibold">{fmt(b.qty)}</td>
                    <td className="py-3.5 text-right"><Pill tone="green" className="rounded-md">{b.status}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className={cn(card, 'p-5')}>
          <CardHead
            icon={<BarChart3 size={18} />}
            title="Count History"
            action={
              <Link href="/in-stock/cycle-count" className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline">
                View All <ArrowRight size={13} />
              </Link>
            }
          />
          <div className="thin-scroll mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[0.86rem]">
              <thead className="text-[0.8rem] text-ink-2">
                <tr className="border-b border-line">
                  <th className="py-3 font-medium">Count Date</th>
                  <th className="py-3 font-medium">Count Type</th>
                  <th className="py-3 text-right font-medium">Counted<br />Qty</th>
                  <th className="py-3 text-right font-medium">Variance</th>
                  <th className="py-3 text-right font-medium">By</th>
                </tr>
              </thead>
              <tbody className="[&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
                {d.counts.map(c => (
                  <tr key={c.date}>
                    <td className="py-3.5">{c.date}</td>
                    <td className="py-3.5">{c.type}</td>
                    <td className="py-3.5 text-right font-semibold">{fmt(c.qty)}</td>
                    <td className={cn('py-3.5 text-right font-semibold', c.variance < 0 ? 'text-red' : c.variance > 0 ? 'text-green' : '')}>{signed(c.variance)}</td>
                    <td className="py-3.5 text-right text-ink-2">{c.by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Modal open={qcOpen} onClose={() => setQcOpen(false)} label="QC Report" className="max-w-[520px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-green-soft text-green"><ShieldCheck size={20} /></span>
            <div className="flex-1">
              <h2 className="text-[1.2rem] font-semibold">QC Report · {d.qc.ref}</h2>
              <p className="text-[0.86rem] text-ink-2">{d.name} ({d.sku})</p>
            </div>
            <ModalClose onClick={() => setQcOpen(false)} />
          </div>
          <div className="mt-4 divide-y divide-line rounded-xl border border-line px-4 text-[0.88rem]">
            {[
              ['QC Status', d.qc.status],
              ['QC Date', d.qc.date],
              ['Sample Result', d.qc.result],
              ['Batches sampled', d.batches.map(b => b.batch).join(', ')],
              ['Moisture', '1.2% (≤ 1.5%)'],
              ['Nutrient assay (N:P:K)', '12.1 : 32.0 : 16.2'],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <span className="text-ink-2">{k}</span>
                <b className="text-right">{v}</b>
              </div>
            ))}
          </div>
          <div className="mt-5 flex justify-end gap-2.5">
            <InvBtn onClick={() => setQcOpen(false)}>Close</InvBtn>
            <InvBtn
              variant="orange"
              onClick={() => {
                downloadCsv(`${d.qc.ref}.csv`, [['QC Ref', 'Status', 'Date', 'Result'], [d.qc.ref, d.qc.status, d.qc.date, d.qc.result]]);
                toast.success('QC report downloaded', d.qc.ref);
              }}>
              <Download size={15} /> Download
            </InvBtn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
