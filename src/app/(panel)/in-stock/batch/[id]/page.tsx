'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import type {ReactNode} from 'react';
import {ArrowLeftRight, ArrowRight, Box, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, Copy, Download, Factory, FileText, MapPin, Package, Printer, QrCode, Share2, ShieldCheck, ShoppingCart, Tag, Warehouse, Zap} from 'lucide-react';
import {Ring} from '@/components/charts';
import {InvBtn, InvCrumbs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {inventoryBatchRepository, type TraceDetail} from '@/repositories/inventory-batch.repository';
import {toast} from '@/store';

const JOURNEY_ICON: Record<string, ReactNode> = {
  factory: <Factory size={18} />,
  swap: <ArrowLeftRight size={18} />,
  shield: <ShieldCheck size={18} />,
  box: <Box size={18} />,
  qr: <QrCode size={18} />,
  pin: <MapPin size={18} />,
  cart: <ShoppingCart size={18} />,
};

function download(name: string, body: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([body], {type}));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

const Card = ({children, className}: {children: ReactNode; className?: string}) => <section className={cn('rounded-[18px] border border-line bg-surface p-5 shadow-card', className)}>{children}</section>;
const IconDot = ({children}: {children: ReactNode}) => <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-soft text-brand">{children}</span>;
const Small = ({children}: {children: ReactNode}) => <p className="text-[0.74rem] text-ink-3">{children}</p>;

function TraceView({d}: {d: TraceDetail}) {
  const exportCsv = () => {
    const rows = [['#', 'Event', 'Reference No.', 'From', 'To', 'Qty (Units)', 'Date & Time'], ...d.audit.map((a, i) => [i + 1, a.event, a.ref, a.from, a.to, a.qty, a.at])];
    download(`${d.id}-movement-audit.csv`, rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv;charset=utf-8');
    toast.success('Export ready', `${d.id}-movement-audit.csv downloaded.`);
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied', `Share link for ${d.id} copied to the clipboard.`);
    } catch {
      toast.info('Share link', window.location.href);
    }
  };
  const copySku = async () => {
    try {
      await navigator.clipboard.writeText(d.sku);
      toast.success('SKU copied', d.sku);
    } catch {
      toast.info('SKU', d.sku);
    }
  };

  return (
    <div className="rise space-y-5">
      <div className="space-y-2">
        <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Batch & Location', href: '/in-stock/batch'}, {label: 'Batch Traceability Details'}]} />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="flex-1 text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Batch Traceability Details</h1>
          <InvBtn onClick={() => window.print()}>
            <Printer size={16} /> Print
          </InvBtn>
          <InvBtn onClick={share}>
            <Share2 size={16} /> Share
          </InvBtn>
          <InvBtn variant="orange" onClick={exportCsv}>
            <Download size={16} /> Export
          </InvBtn>
        </div>
      </div>

      {/* Product header */}
      <Card className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex gap-5">
          <span className="grid size-[136px] shrink-0 place-items-center rounded-2xl border border-line bg-[linear-gradient(160deg,#e9f7ee,#cdebd6)] text-[3.4rem] shadow-card dark:bg-[linear-gradient(160deg,#16261c,#1d3325)]" aria-hidden>
            🌱
          </span>
          <div className="min-w-0">
            <Pill tone="orange">{d.category}</Pill>
            <h2 className="mt-3 text-[1.15rem] leading-snug font-bold">{d.product}</h2>
            <p className="mt-1 text-[0.84rem] text-ink-2">{d.description}</p>
            <p className="mt-4 text-[0.76rem] text-ink-3">SKU</p>
            <p className="flex items-center gap-2 text-[0.88rem] font-semibold">
              {d.sku}
              <button type="button" aria-label="Copy SKU" onClick={copySku} className="text-ink-3 hover:text-brand">
                <Copy size={13} />
              </button>
            </p>
          </div>
        </div>
        <div className="space-y-4 border-line lg:border-x lg:px-5">
          <div className="flex gap-3">
            <IconDot>
              <Tag size={16} />
            </IconDot>
            <div>
              <Small>Batch Number</Small>
              <p className="text-[0.9rem] font-semibold">{d.id}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <IconDot>
              <Building2 size={16} />
            </IconDot>
            <div>
              <Small>Manufacturer</Small>
              <p className="text-[0.88rem] font-semibold">{d.manufacturer}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <IconDot>
              <CalendarDays size={16} />
            </IconDot>
            <div className="flex flex-1 flex-wrap items-end justify-between gap-2">
              <div>
                <Small>Expiry Date</Small>
                <p className="text-[0.88rem] font-semibold">{d.expiry}</p>
              </div>
              <Pill tone="green">{d.expiryLeft}</Pill>
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <IconDot>
              <ShieldCheck size={16} />
            </IconDot>
            <Small>Ownership</Small>
            <Pill tone="orange">{d.ownership}</Pill>
          </div>
          <div className="flex gap-3">
            <IconDot>
              <Package size={16} />
            </IconDot>
            <div>
              <Small>Received (GRN)</Small>
              <p className="text-[0.88rem] font-semibold">
                {d.grn} <span className="mx-1.5 text-line-strong">|</span> {d.received}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <IconDot>
              <MapPin size={16} />
            </IconDot>
            <div>
              <Small>Current Location</Small>
              <p className="flex flex-wrap items-center gap-1 text-[0.88rem] font-semibold">
                {d.locationPath.map((p, i) => (
                  <span key={p} className="inline-flex items-center gap-1">
                    {i ? <ChevronRight size={12} className="text-ink-3" /> : null}
                    {p}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* Journey */}
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <Zap size={17} className="text-brand" />
          <h2 className="flex-1 text-[1.02rem] font-semibold">Batch Traceability Journey</h2>
          <Pill tone="green">
            <CheckCircle2 size={13} /> End-to-End Visibility
          </Pill>
        </div>
        <div className="thin-scroll mt-5 overflow-x-auto pb-1">
          <ol className="flex min-w-[900px] items-start">
            {d.journey.map((s, i) => (
              <li key={s.title} className="flex flex-1 items-start">
                {i ? <ArrowRight size={13} className="mt-5 shrink-0 text-ink-3" /> : null}
                <div className="flex flex-1 flex-col items-center px-1 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-orange-soft text-brand">{JOURNEY_ICON[s.icon]}</span>
                  <p className="mt-3 text-[0.84rem] leading-tight font-semibold">{s.title}</p>
                  <p className="mt-1 text-[0.76rem] text-ink-2">{s.ref}</p>
                  <p className="mt-1 text-[0.72rem] text-ink-3">{s.at}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <h2 className="flex items-center gap-2 text-[1.02rem] font-semibold">
            <Clock3 size={17} className="text-brand" /> Movement Audit <span className="font-normal text-ink-2">(Batch Lifecycle)</span>
          </h2>
          <InvTable
            className="mt-4"
            minW={560}
            head={[
              '#',
              'Event',
              <span key="r" className="leading-tight">
                Reference
                <br />
                No.
              </span>,
              'From → To',
              <span key="q" className="leading-tight">
                Qty
                <br />
                (Units)
              </span>,
              'Date & Time',
            ]}>
            {d.audit.map((a, i) => (
              <tr key={a.ref}>
                <Td className="text-ink-2">{i + 1}</Td>
                <Td className="font-semibold">{a.event}</Td>
                <Td className="text-ink-2">{a.ref}</Td>
                <Td className="text-ink-2">{a.to ? `${a.from} → ${a.to}` : a.from}</Td>
                <Td className="font-semibold">{a.qty}</Td>
                <Td className="text-ink-2">{a.at}</Td>
              </tr>
            ))}
          </InvTable>
        </Card>

        <Card>
          <h2 className="flex items-center gap-2 text-[1.02rem] font-semibold">
            <FileText size={17} className="text-brand" /> Documents ({d.documents.length})
          </h2>
          <ul className="mt-4 space-y-3">
            {d.documents.map(doc => (
              <li key={doc.name} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-red-soft text-[0.62rem] font-bold text-red">PDF</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.86rem] font-semibold">{doc.name}</span>
                  <span className="text-[0.74rem] text-ink-3">{doc.size}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Download ${doc.name}`}
                  onClick={() => {
                    download(doc.name.replace(/\.pdf$/, '.txt'), `${doc.name}\nBatch: ${d.id}\nProduct: ${d.product}\nSKU: ${d.sku}\nManufacturer: ${d.manufacturer}\n`);
                    toast.success('Download started', doc.name);
                  }}
                  className="text-brand hover:text-brand-deep">
                  <Download size={16} />
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="flex flex-col">
          <h2 className="flex items-center gap-2 text-[1.02rem] font-semibold">
            <Warehouse size={17} className="text-brand" /> Warehouse Location
          </h2>
          <div className="mt-3 flex gap-2">
            <Pill tone="orange">{d.warehouse.wh}</Pill>
            <Pill tone="orange">{d.warehouse.zone}</Pill>
          </div>
          <div className="relative mt-3 aspect-[16/8] overflow-hidden rounded-xl">
            <Image src="/Forklift with Pallets (2).png" alt="Storage rack" fill sizes="300px" className="object-cover" />
          </div>
          <div className="mt-3 text-[0.84rem]">
            {[
              ['Rack', d.warehouse.rack],
              ['Bin', d.warehouse.bin],
              ['Pallet', d.warehouse.pallet],
              ['Qty', d.warehouse.qty],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1">
                <span className="text-ink-3">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
          </div>
          <span className="flex-1" />
          <Link href="/in-stock/locations" className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-brand/60 text-[0.88rem] font-semibold text-brand transition hover:bg-orange-soft">
            View Bin Location <ArrowRight size={14} />
          </Link>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div>
          <p className="flex items-center gap-2 text-[0.88rem] font-semibold">
            <ShieldCheck size={15} className="text-brand" /> Batch Status
          </p>
          <Pill tone="green" className="mt-2">
            <CheckCircle2 size={13} /> {d.status.state}
          </Pill>
        </div>
        <span className="hidden flex-1 lg:block" />
        {[
          ['Total Received', d.status.received],
          ['Available Stock', d.status.available],
          ['Reserved', d.status.reserved],
          ['Dispatched', d.status.dispatched],
        ].map(([k, v], i) => (
          <div key={k} className={cn('pr-8', i < 3 && 'sm:border-r sm:border-line')}>
            <p className="text-[0.76rem] text-ink-3">{k}</p>
            <p className="mt-1 text-[1rem] font-bold">{v}</p>
          </div>
        ))}
        <span className="hidden flex-1 lg:block" />
        <div className="flex items-center gap-3">
          <Ring pct={d.status.pct} size={46} stroke={5} tone="orange" />
          <div>
            <p className="text-[1rem] font-bold">{d.status.pct}%</p>
            <p className="text-[0.74rem] text-ink-3">Available</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function BatchTraceabilityPage() {
  const {id} = useParams<{id: string}>();
  const batchId = decodeURIComponent(id ?? 'BCH-2409-1187');
  const res = useResource(() => inventoryBatchRepository.trace(batchId), [batchId]);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <TraceView d={d} />;
}
