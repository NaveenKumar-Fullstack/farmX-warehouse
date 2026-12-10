'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {Check, Download, FileText, Printer} from 'lucide-react';
import {FlowCrumbs} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, LineTabs, Thumb} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type Tab = 'overview' | 'items' | 'qc' | 'grn' | 'docs' | 'log';
const TABS: {id: Tab; label: string}[] = [
  {id: 'overview', label: 'Consignment Overview'},
  {id: 'items', label: 'Received Items'},
  {id: 'qc', label: 'QC Details'},
  {id: 'grn', label: 'GRN Details'},
  {id: 'docs', label: 'Documents'},
  {id: 'log', label: 'Activity Log'},
];
const btn = 'inline-flex h-9 items-center gap-1.5 rounded-sm border border-line bg-surface px-3.5 text-[0.84rem] font-semibold hover:border-line-strong hover:text-brand';

function Row({k, v, strong}: {k: string; v: ReactNode; strong?: boolean}) {
  return (
    <div className="flex justify-between gap-3 text-[0.86rem]">
      <dt className="text-ink-2">{k}</dt>
      <dd className={cn('text-right font-semibold', strong && 'text-[#c2410c] dark:text-orange')}>{v}</dd>
    </div>
  );
}

/** Figma "Consignment Details". */
export default function ConsignmentDetailPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => grnflowRepository.consignment(decodeURIComponent(id)), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <PageSkeleton />;

  const download = () => {
    downloadBlob(
      makePdf([
        {text: 'Goods Received Note', size: 18, bold: true},
        {text: `${d.grn}  -  ${d.grnInfo.date}`, size: 9, color: [0.06, 0.48, 0.33]},
        {text: `${d.id}  -  ${d.asn}  -  ${d.po}  -  ${d.supplier.name}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...d.items.map(i => ({text: `${i.sku}  ${i.name}`, right: `${i.accepted} / ${i.ordered} ${i.unit}`})),
        {rule: true},
        {text: `Received by ${d.grnInfo.by}`},
      ]),
      `${d.grn}.pdf`,
    );
    toast.success('GRN downloaded', `${d.grn}.pdf`);
  };

  const items = (
    <Box title={`Consignment Items (${d.items.length})`}>
      <GridTable head={['SKU / Product', 'Ordered', 'Received', 'Accepted', 'Variance', 'QC Status']} min={520}>
        {d.items.map(i => {
          const v = i.received - i.ordered;
          return (
            <tr key={i.sku}>
              <td className="px-3 py-2.5">
                <span className="flex items-center gap-3">
                  <Thumb className="hidden size-9 2xl:grid" />
                  <span>
                    <b className="block">{i.sku}</b>
                    <span className="text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2">{i.name}</span>
                  </span>
                </span>
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                {i.ordered} {i.unit}
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                {i.received} {i.unit}
              </td>
              <td className="px-3 py-2.5 whitespace-nowrap">
                {i.accepted} {i.unit}
              </td>
              <td className={cn('px-3 py-2.5 whitespace-nowrap', v < 0 && 'font-semibold text-[#b42318]')}>{v === 0 ? '0' : `${v} ${i.unit}`}</td>
              <td className="px-3 py-2.5">
                <Chip tone="green" check>
                  Passed
                </Chip>
              </td>
            </tr>
          );
        })}
      </GridTable>
    </Box>
  );
  const docs = (
    <Box title={`Documents (${d.docs.length})`}>
      <ul className="divide-y divide-line">
        {d.docs.map(f => (
          <li key={f.name}>
            <button onClick={() => toast.success('Opening document', f.name)} className="flex w-full items-center gap-3 py-2.5 text-left text-[0.86rem] hover:text-brand">
              <FileText size={15} className="shrink-0 text-ink-3" />
              <span className="flex-1">{f.name}</span>
              <span className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{f.size}</span>
            </button>
          </li>
        ))}
      </ul>
    </Box>
  );

  return (
    <div className="rise space-y-4">
      <div>
        <FlowCrumbs items={[{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'GRN & Consignments', href: '/inbound/consignments'}, {label: 'Consignment Detail'}]} />
        <h1 className="mt-2 text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">Consignment Details</h1>
        <p className="mt-1 text-ink-2">Track the complete inbound journey, verify received quantities and generate GRN.</p>
      </div>

      <section className="rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <AssetImage name="truckPhoto" sizes="160px" className="h-[86px] w-40 -scale-x-100 rounded-xl border border-line object-cover" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <b className="text-[1.2rem]">Consignment {d.id}</b> <Chip tone="green">GRN Completed</Chip>
            </p>
            <p className="mt-1 text-[0.86rem] text-ink-2">
              ASN: {d.asn} · PO: {d.po} · Arrival: {d.arrival}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={download} className={btn}>
              <Download size={14} /> Download GRN
            </button>
            <button onClick={() => window.print()} className={btn}>
              <Printer size={14} /> Print
            </button>
          </div>
        </div>
        <ol className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 sm:grid-cols-3 xl:grid-cols-6">
          {d.steps.map((s, i) => (
            <li key={s.label} className={cn('rounded-xl border px-3 py-2 text-center', i === d.steps.length - 1 ? 'border-green/25 bg-green-soft' : 'border-line')}>
              <p className="flex items-center justify-center gap-1 text-[0.9rem] font-semibold text-[#0f6b4f] dark:text-green">
                <Check size={13} strokeWidth={3} /> {s.label}
              </p>
              <p className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{s.at}</p>
            </li>
          ))}
        </ol>
        <LineTabs className="mt-4" tabs={TABS} value={tab} onChange={setTab} />
      </section>

      {tab === 'overview' ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Box title="Supplier Details">
              <p className="font-semibold">{d.supplier.name}</p>
              <p className="mt-1 text-[0.84rem] text-ink-2">
                {d.supplier.code} · {d.supplier.city}
              </p>
              <p className="mt-1 text-[0.84rem] text-ink-2">{d.supplier.phone}</p>
            </Box>
            <Box title="Vehicle Details">
              <dl className="space-y-1.5">
                <Row k="Vehicle No." v={d.vehicle.no} />
                <Row k="Driver" v={d.vehicle.driver} />
                <Row k="Contact" v={d.vehicle.contact} />
              </dl>
            </Box>
            <Box title="Dock & Scheduling">
              <dl className="space-y-1.5">
                <Row k="Dock" v={<Chip tone="blue">{d.dock.dock}</Chip>} />
                <Row k="Scheduled" v={d.dock.scheduled} />
                <Row k="Unloading" v={d.dock.unloading} />
              </dl>
            </Box>
            <Box title="GRN Information" className="bg-[#f6fbf8] dark:bg-surface">
              <dl className="space-y-1.5">
                <Row k="GRN No." v={d.grnInfo.no} strong />
                <Row k="GRN Date" v={d.grnInfo.date} />
                <Row k="Received By" v={d.grnInfo.by} />
              </dl>
            </Box>
          </div>
          <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            {items}
            {docs}
          </div>
        </>
      ) : tab === 'items' ? (
        items
      ) : tab === 'docs' ? (
        docs
      ) : tab === 'qc' ? (
        <Box title="QC Details" right={<Chip tone="green" check>QC Passed</Chip>}>
          <GridTable head={['Check', 'Result']} min={360}>
            {d.qc.map(c => (
              <tr key={c.param}>
                <td className="px-3 py-2.5">{c.param}</td>
                <td className="px-3 py-2.5">
                  <Chip tone="green" check>
                    {c.result}
                  </Chip>
                </td>
              </tr>
            ))}
          </GridTable>
        </Box>
      ) : tab === 'grn' ? (
        <Box title="GRN Details" right={<Link href={`/inbound/grn/${d.grn}`} className="text-[0.86rem] font-semibold text-[#c2410c] dark:text-orange">Open GRN →</Link>}>
          <dl className="grid max-w-[560px] gap-2">
            <Row k="GRN No." v={d.grnInfo.no} strong />
            <Row k="GRN Date" v={d.grnInfo.date} />
            <Row k="Received By" v={d.grnInfo.by} />
            <Row k="Accepted" v={d.items.map(i => `${i.accepted} ${i.unit}`).join(' · ')} />
          </dl>
        </Box>
      ) : (
        <Box title="Activity Log">
          <ol className="relative space-y-4 border-l border-line pl-5">
            {d.log.map(l => (
              <li key={l.at} className="relative text-[0.88rem]">
                <span className="absolute top-1.5 -left-[25px] size-2.5 rounded-full bg-[#ea580c]" />
                <b>{l.text}</b>
                <p className="text-[0.8rem] text-ink-2">{l.at}</p>
              </li>
            ))}
          </ol>
        </Box>
      )}
    </div>
  );
}
