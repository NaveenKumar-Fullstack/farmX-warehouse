'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, Building2, CalendarDays, Check, ChevronLeft, ChevronRight, Download, Expand, Eye, FileText, Info, Layers, Package, Paperclip, ScanLine, Square, TriangleAlert, X, Zap} from 'lucide-react';
import {InvBtn, InvHeader, Pill} from '@/components/inventory/InvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository, type GrnDetail, type TimelineStep} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';

const TABS = ['Stock Detail', 'Accounting Entries', 'Batch & Location', 'Verification & Approval', 'Activity Log'] as const;
type Tab = (typeof TABS)[number];
const card = 'rounded-[18px] border border-line bg-surface p-5 shadow-card';
const iconBtn = 'grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:border-brand hover:text-brand';
const money = (n: number) => `₹ ${n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

function Head({icon, title, className}: {icon: ReactNode; title: ReactNode; className?: string}) {
  return (
    <h2 className={cn('flex items-center gap-2 text-[1.02rem] font-semibold', className)}>
      <span className="text-brand">{icon}</span>
      {title}
    </h2>
  );
}

function Timeline({steps}: {steps: TimelineStep[]}) {
  return (
    <ol className="mt-4 space-y-4">
      {steps.map((s, i) => (
        <li key={s.title} className="relative flex gap-3 pl-0">
          {i < steps.length - 1 ? <span className="absolute top-6 bottom-[-14px] left-[9px] w-px bg-line" /> : null}
          <span className={cn('relative z-10 mt-0.5 grid size-[19px] shrink-0 place-items-center rounded-full', s.state === 'done' ? 'bg-green text-white' : s.state === 'active' ? 'border-2 border-orange bg-surface' : 'border-2 border-line bg-surface')}>
            {s.state === 'done' ? <Check size={11} strokeWidth={3} /> : s.state === 'active' ? <span className="size-2 rounded-full bg-orange" /> : null}
          </span>
          <div className="min-w-0 flex-1 text-[0.8rem]">
            <p className="flex flex-wrap items-center gap-2 text-[0.86rem] font-semibold">
              {s.title}
              {s.state === 'active' ? <Pill tone="orange" dot className="text-[0.68rem]">In Progress</Pill> : s.state === 'pending' ? <Pill tone="grey" dot className="text-[0.68rem]">Pending</Pill> : null}
            </p>
            {s.by || s.meta ? (
              <p className="mt-0.5 text-ink-3">
                {s.by ? <span className={s.state === 'active' ? 'text-orange' : undefined}>By {s.by}</span> : null}
                {s.by && s.meta ? ' • ' : null}
                {s.meta}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}

function Discrepancy({d}: {d: GrnDetail}) {
  return (
    <section className="flex flex-col overflow-hidden rounded-[18px] border border-[#fbd5cf] bg-surface shadow-card dark:border-line">
      <div className="bg-red-soft/60 px-5 py-4">
        <Head icon={<TriangleAlert size={17} className="text-red" />} title={<span className="text-red">Discrepancy Alert</span>} />
      </div>
      <div className="thin-scroll overflow-x-auto px-5">
        <table className="w-full min-w-[340px] text-left text-[0.84rem]">
          <thead className="text-ink-2">
            <tr className="border-b border-line">
              <th className="py-3 font-medium">Parameter</th>
              <th className="py-3 font-medium">Invoice</th>
              <th className="py-3 font-medium">GRN (Received)</th>
              <th className="py-3 text-right font-medium">Difference</th>
            </tr>
          </thead>
          <tbody>
            {d.discrepancy.map(x => (
              <tr key={x.parameter}>
                <td className="py-3.5">{x.parameter}</td>
                <td className="py-3.5 font-semibold">{fmt(x.invoice)}</td>
                <td className="py-3.5 font-semibold">{fmt(x.grn)}</td>
                <td className="py-3.5 text-right">
                  <span className="rounded-md bg-red-soft px-2 py-0.5 font-semibold text-red">{x.diff}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex-1" />
      <p className="m-4 flex gap-2.5 rounded-xl border border-line bg-blue-soft/50 px-4 py-3 text-[0.82rem]">
        <Info size={16} className="mt-0.5 shrink-0 text-blue" />
        <span>
          <b>Note:</b> {d.note}
        </span>
      </p>
    </section>
  );
}

export default function AccountingStockDetailPage() {
  const {grn} = useParams<{grn: string}>();
  const res = useResource(() => inventoryStockRepository.grn(grn), [grn]);
  const d = res.data;
  const [tab, setTab] = useState<Tab>('Stock Detail');
  const [decision, setDecision] = useState<'Posted' | 'Rejected' | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState('Quantity mismatch: 10 bags short against invoice.');
  const [preview, setPreview] = useState<string | null>(null);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const status = decision ?? d.status;
  const decided = status === 'Posted' || status === 'Rejected';
  const steps: TimelineStep[] =
    status === 'Posted'
      ? d.timeline.map(s => ({...s, state: 'done', ...(s.title === 'Final Approval' ? {by: 'Aisha', meta: 'Approved & posted just now'} : {})}))
      : status === 'Rejected'
        ? d.timeline.map(s => (s.title === 'Final Approval' ? {...s, state: 'done', by: 'Aisha', meta: 'Rejected just now'} : s))
        : d.timeline;
  const s = d.summary;

  const decide = async (next: 'Posted' | 'Rejected') => {
    setBusy(true);
    try {
      await inventoryStockRepository.decide(d.grn, next);
      setDecision(next);
      setRejectOpen(false);
      if (next === 'Posted') toast.success('Approved & posted', `${d.grn} posted to accounting stock (${money(s.total)}).`);
      else toast.error('GRN rejected', `${d.grn} sent back: ${reason || 'no reason given'}`);
    } catch (e) {
      toast.error('Action failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const downloadDoc = (name: string) => {
    downloadCsv(name.replace(/\.pdf$/i, '.csv'), [['Document', name], ['GRN', d.grn], ['Invoice', d.invoice], ['Supplier', d.supplier.name], ['Item', d.item.name], ['Quantity', `${s.invoiceQty} Bags`], ['Value', s.total]]);
    toast.success('Downloaded', name);
  };
  const downloadAll = () => {
    downloadCsv(`${d.grn}.csv`, [
      ['Field', 'Value'],
      ['GRN', d.grn],
      ['Status', status],
      ['Invoice', d.invoice],
      ['Delivery Challan', d.challan],
      ['Receipt Date', d.receiptDate],
      ['Posting Date', d.postingDate],
      ['Item', `${d.item.name} (${d.item.code})`],
      ['Supplier', `${d.supplier.name} (${d.supplier.code})`],
      ['Invoice Quantity', s.invoiceQty],
      ['Received Quantity', s.receivedQty],
      ['Rate', s.rate],
      ['Total Value', s.total],
    ]);
    toast.success('Downloaded', `${d.grn} summary saved as CSV.`);
  };

  const actions = (
    <div className="flex flex-wrap justify-end gap-3">
      <InvBtn variant="outline-red" onClick={() => setRejectOpen(true)} disabled={decided || busy} className="min-w-[92px]">
        <X size={15} /> Reject
      </InvBtn>
      <InvBtn variant="orange" onClick={() => decide('Posted')} disabled={decided || busy} className="min-w-[150px]">
        <Check size={15} /> {status === 'Posted' ? 'Posted' : 'Approve & Post'}
      </InvBtn>
    </div>
  );

  const invoicePreview = (big?: boolean) => (
    <div className={cn('rounded-xl border border-line bg-surface p-4 text-ink', big ? 'text-[0.86rem]' : 'text-[0.62rem]')}>
      <div className="flex items-start gap-2">
        <span className={cn('grid shrink-0 place-items-center rounded-md bg-green-soft font-bold text-green', big ? 'size-9' : 'size-6')}>G</span>
        <div className="flex-1">
          <p className="font-semibold">GreenGrow</p>
          <p className="text-ink-3">Agro Chemicals Pvt. Ltd.</p>
        </div>
        <div className="text-right">
          <p className={cn('font-bold', big ? 'text-[1rem]' : 'text-[0.74rem]')}>TAX INVOICE</p>
          <p className="text-ink-3">Invoice No.: {d.invoice}</p>
          <p className="text-ink-3">
            Date: <b className="text-ink">{d.receiptDate}</b>
          </p>
        </div>
      </div>
      <table className="mt-4 w-full text-left">
        <thead className="text-ink-2">
          <tr className="border-y border-line">
            <th className="py-1.5 font-medium">S. No.</th>
            <th className="py-1.5 font-medium">Description</th>
            <th className="py-1.5 font-medium">Qty</th>
            <th className="py-1.5 font-medium">Rate (₹)</th>
            <th className="py-1.5 text-right font-medium">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <td className="py-2">1</td>
            <td className="py-2">NPK 12:32:16 Fertilizer (50 kg)</td>
            <td className="py-2">{fmt(s.invoiceQty)} Bags</td>
            <td className="py-2">{s.rate.toFixed(2)}</td>
            <td className="py-2 text-right font-semibold">{s.total.toLocaleString('en-IN', {minimumFractionDigits: 2})}</td>
          </tr>
        </tbody>
      </table>
      <div className="mt-4 ml-auto w-1/2 space-y-1">
        <span className="block h-1.5 rounded bg-track" />
        <span className="block h-1.5 w-4/5 rounded bg-track" />
      </div>
    </div>
  );

  const stockDetail = (
    <div className="grid gap-4 xl:grid-cols-[1fr_0.5fr]">
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <section className={card}>
            <Head icon={<Package size={16} />} title="Item Details" />
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <span className="grid h-[86px] w-[96px] place-items-center overflow-hidden rounded-xl border border-line bg-surface-2">
                <AssetImage name="box" sizes="96px" className="h-16 w-auto object-contain" />
              </span>
              <div className="space-y-1 text-[0.84rem] text-ink-2">
                <p className="text-[0.98rem] font-semibold text-ink">{d.item.name}</p>
                <p>Item Code: <b className="text-ink">{d.item.code}</b></p>
                <p>Category: <b className="text-ink">{d.item.category}</b></p>
                <p>UoM: <b className="text-ink">{d.item.uom}</b></p>
              </div>
            </div>
          </section>
          <section className={card}>
            <Head icon={<ArrowLeftRight size={16} />} title="Supplier Details" />
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <span className="grid h-[86px] w-[96px] place-items-center rounded-xl bg-orange-soft text-orange">
                <Building2 size={34} />
              </span>
              <div className="min-w-0 flex-1 space-y-1 text-[0.82rem] text-ink-2">
                <p className="text-[0.96rem] leading-snug font-semibold text-ink">{d.supplier.name}</p>
                <p>Supplier Code: <b className="text-ink">{d.supplier.code}</b></p>
                <p>GSTIN:<br /><b className="text-ink">{d.supplier.gstin}</b></p>
                <p>Location: <b className="text-ink">{d.supplier.location}</b></p>
              </div>
            </div>
          </section>
        </div>

        <section className={card}>
          <Head icon={<Layers size={16} />} title="Quantity & Value Summary" />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {[
              {label: 'Invoice Quantity', value: <>{fmt(s.invoiceQty)} <span className="text-[0.8rem] font-normal text-ink-2">Bags</span></>, go: () => setPreview('invoice')},
              {label: 'Received (GRN)', value: <>{fmt(s.receivedQty)} <span className="block text-[0.8rem] font-normal text-ink-2">Bags</span></>, ok: true, go: () => setTab('Batch & Location')},
              {label: 'Accounting Stock', value: <>{fmt(s.accountingQty)} <span className="text-[0.8rem] font-normal text-ink-2">Bags</span></>, go: () => setTab('Accounting Entries')},
              {label: 'Rate (per Bag)', value: <>₹<br />{s.rate.toLocaleString('en-IN', {minimumFractionDigits: 2})}</>, go: () => setPreview('invoice')},
              {label: 'Total Value', value: <>₹<br />{s.total.toLocaleString('en-IN', {minimumFractionDigits: 2})}</>, hot: true, go: () => setTab('Accounting Entries')},
            ].map(b => (
              <button key={b.label} type="button" onClick={b.go} className={cn('relative rounded-xl border p-3.5 text-left transition hover:border-brand', b.hot ? 'border-[#fdc9a4] bg-orange-soft dark:border-line' : 'border-line')}>
                <span className={cn('flex items-start justify-between gap-1 text-[0.76rem]', b.hot ? 'text-brand' : 'text-ink-2')}>
                  {b.label} <ChevronRight size={12} className="mt-0.5 shrink-0" />
                </span>
                <span className={cn('mt-2 block text-[1.05rem] font-bold break-all', b.hot && 'text-[#c2410c] dark:text-orange')}>{b.value}</span>
                {b.ok ? <span className="absolute right-3 bottom-4 grid size-4 place-items-center rounded-full bg-green-soft text-green"><Check size={10} strokeWidth={3} /></span> : null}
              </button>
            ))}
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-[0.8fr_1fr]">
          <section className={card}>
            <Head icon={<Zap size={16} />} title="Verification Timeline" />
            <Timeline steps={steps} />
          </section>
          <Discrepancy d={d} />
        </div>
      </div>

      <div className="space-y-4">
        <section className={card}>
          <Head icon={<Paperclip size={16} />} title={`Attached Documents (${d.documents.length})`} />
          <ul className="mt-4 space-y-3">
            {d.documents.map(doc => (
              <li key={doc.name} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-md bg-red text-[0.58rem] font-bold text-white">PDF</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.84rem] font-semibold">{doc.name}</p>
                  <p className="text-[0.7rem] text-ink-3">
                    {doc.size} • Uploaded on {doc.uploaded}
                  </p>
                </div>
                <button type="button" aria-label={`Preview ${doc.name}`} onClick={() => setPreview(doc.name)} className="text-ink-3 hover:text-brand"><Eye size={16} /></button>
                <button type="button" aria-label={`Download ${doc.name}`} onClick={() => downloadDoc(doc.name)} className="text-ink-3 hover:text-brand"><Download size={16} /></button>
              </li>
            ))}
          </ul>
          <div className="relative mt-4 rounded-xl border border-line p-3">
            <button type="button" aria-label="Expand invoice preview" onClick={() => setPreview('invoice')} className="absolute -top-3 -right-3 grid size-7 place-items-center rounded-full border border-line bg-surface text-ink-2 shadow-card hover:text-brand">
              <Expand size={13} />
            </button>
            {invoicePreview()}
            <div className="mt-3 flex items-center justify-center gap-4 text-[0.82rem]">
              <button type="button" aria-label="Previous page" disabled className="grid size-6 place-items-center rounded-full border border-line text-ink-3 disabled:opacity-60"><ChevronLeft size={12} /></button>
              1 / 1
              <button type="button" aria-label="Next page" disabled className="grid size-6 place-items-center rounded-full border border-line text-ink-3 disabled:opacity-60"><ChevronRight size={12} /></button>
            </div>
          </div>
        </section>
        <div className="pt-2 xl:pt-16">{actions}</div>
      </div>
    </div>
  );

  const debit = d.entries.reduce((t, e) => t + e.debit, 0);
  const credit = d.entries.reduce((t, e) => t + e.credit, 0);
  const content: Record<Tab, ReactNode> = {
    'Stock Detail': stockDetail,
    'Accounting Entries': (
      <section className={card}>
        <Head icon={<FileText size={16} />} title="Journal Entries" />
        <div className="thin-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[0.86rem]">
            <thead className="bg-table-head text-[0.78rem] text-ink-2">
              <tr>
                <th className="rounded-l-lg px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Account</th>
                <th className="px-4 py-3 font-semibold">Voucher</th>
                <th className="px-4 py-3 text-right font-semibold">Debit (₹)</th>
                <th className="rounded-r-lg px-4 py-3 text-right font-semibold">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-line">
              {d.entries.map(e => (
                <tr key={e.account}>
                  <td className="px-4 py-3 text-ink-2">{e.date}</td>
                  <td className="px-4 py-3 font-medium">{e.account}</td>
                  <td className="px-4 py-3 text-ink-2">{e.ref}</td>
                  <td className="px-4 py-3 text-right">{e.debit ? money(e.debit) : '—'}</td>
                  <td className="px-4 py-3 text-right">{e.credit ? money(e.credit) : '—'}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className="px-4 py-3" colSpan={3}>Total {debit === credit ? <Pill tone="green" className="ml-2">Balanced</Pill> : <Pill tone="red" className="ml-2">Unbalanced</Pill>}</td>
                <td className="px-4 py-3 text-right">{money(debit)}</td>
                <td className="px-4 py-3 text-right">{money(credit)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.8rem] text-ink-3">{status === 'Posted' ? 'Entries posted to the general ledger.' : 'Entries are provisional until the GRN is approved & posted.'}</p>
      </section>
    ),
    'Batch & Location': (
      <section className={card}>
        <Head icon={<Layers size={16} />} title="Batch & Location" />
        <div className="thin-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[0.86rem]">
            <thead className="bg-table-head text-[0.78rem] text-ink-2">
              <tr>
                <th className="rounded-l-lg px-4 py-3 font-semibold">Batch No.</th>
                <th className="px-4 py-3 font-semibold">Qty (Bags)</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Expiry</th>
                <th className="rounded-r-lg px-4 py-3 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-line">
              {d.batches.map(b => (
                <tr key={b.batch}>
                  <td className="px-4 py-3 font-semibold">{b.batch}</td>
                  <td className="px-4 py-3">{fmt(b.qty)}</td>
                  <td className="px-4 py-3 text-ink-2">{b.location}</td>
                  <td className="px-4 py-3 text-ink-2">{b.expiry}</td>
                  <td className="px-4 py-3">
                    <Link href={`/in-stock/batch/${encodeURIComponent(b.batch)}`} className="font-semibold text-brand hover:underline">Trace batch →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.8rem] text-ink-3">
          {fmt(d.batches.reduce((t, b) => t + b.qty, 0))} bags put away against {fmt(s.invoiceQty)} invoiced. <Link href="/in-stock/locations" className="font-semibold text-brand">View storage map</Link>
        </p>
      </section>
    ),
    'Verification & Approval': (
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <Head icon={<Zap size={16} />} title="Verification Timeline" />
          <Timeline steps={steps} />
        </section>
        <div className="flex flex-col gap-4">
          <Discrepancy d={d} />
          {actions}
        </div>
      </div>
    ),
    'Activity Log': (
      <section className={card}>
        <Head icon={<CalendarDays size={16} />} title="Activity Log" />
        <ul className="mt-4 divide-y divide-line">
          {[...(decision ? [{at: 'Just now', who: 'Aisha', what: decision === 'Posted' ? `Approved & posted ${d.grn}` : `Rejected ${d.grn}: ${reason}`}] : []), ...d.activity].map(a => (
            <li key={a.at + a.what} className="flex flex-wrap gap-x-4 gap-y-1 py-3 text-[0.86rem]">
              <span className="w-44 shrink-0 text-ink-3">{a.at}</span>
              <span className="font-semibold">{a.who}</span>
              <span className="text-ink-2">{a.what}</span>
            </li>
          ))}
        </ul>
      </section>
    ),
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Account Stock', href: '/in-stock/accounting'}, {label: 'Account Stock Detail'}]}
        title="Accounting Stock Detail"
        subtitle="Item-wise physical stock, location, batch and count information."
        actions={
          <>
            <Link href="/in-stock/cycle-count/scan" aria-label="Scan & count" className={iconBtn}>
              <ScanLine size={17} />
            </Link>
            <button type="button" aria-label="Download GRN summary" onClick={downloadAll} className={iconBtn}>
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

      <section className="relative overflow-hidden rounded-[18px] border border-line bg-[linear-gradient(100deg,var(--surface)_45%,#fff1e6)] p-5 shadow-card dark:bg-[linear-gradient(100deg,var(--surface)_45%,#2a1a10)]">
        <div className="flex flex-wrap items-start gap-x-8 gap-y-4 pr-0 md:pr-44">
          <div className="flex items-start gap-3">
            <span className="grid size-11 place-items-center rounded-full bg-orange-soft text-brand"><FileText size={19} /></span>
            <div>
              <p className="flex flex-wrap items-center gap-2 text-[1.2rem] font-bold">
                {d.grn} <Pill tone={status === 'Rejected' ? 'red' : 'green'} className="rounded-md">{status}</Pill>
              </p>
              <p className="mt-1 text-[0.84rem] text-ink-2">Accounting Stock Record</p>
            </div>
          </div>
          <span className="hidden h-12 w-px bg-line md:block" />
          <div className="space-y-1 text-[0.84rem] text-ink-2">
            <p>Invoice: <b className="ml-2 text-ink">{d.invoice}</b></p>
            <p>Delivery Challan: <b className="ml-2 text-ink">{d.challan}</b></p>
          </div>
          <span className="hidden h-12 w-px bg-line md:block" />
          <div className="flex items-start gap-3 text-[0.84rem]">
            <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand"><CalendarDays size={15} /></span>
            <div>
              <p className="text-ink-2">Receipt Date</p>
              <b>{d.receiptDate}</b>
            </div>
          </div>
        </div>
        <div className="mt-5 flex items-start gap-3 text-[0.84rem]">
          <span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-brand"><CalendarDays size={15} /></span>
          <div>
            <p className="text-ink-2">Posting Date</p>
            <b>{status === 'Posted' ? 'Posted today' : d.postingDate}</b>
          </div>
        </div>
        <div className="absolute top-1/2 right-6 hidden h-[78px] w-[144px] -translate-y-1/2 place-items-center overflow-hidden rounded-lg bg-[#f3e3d3] md:grid dark:bg-surface-2">
          <AssetImage name="dock" sizes="144px" className="h-full w-full object-cover" />
        </div>
      </section>

      <nav aria-label="GRN sections" className="no-scrollbar flex gap-8 overflow-x-auto border-b border-line">
        {TABS.map(t => (
          <button key={t} type="button" onClick={() => setTab(t)} aria-current={tab === t ? 'page' : undefined} className={cn('-mb-px shrink-0 border-b-2 pb-2.5 text-[0.95rem] transition', tab === t ? 'border-brand font-semibold text-brand' : 'border-transparent text-ink-2 hover:text-ink')}>
            {t}
          </button>
        ))}
      </nav>

      {content[tab]}

      <Modal open={rejectOpen} onClose={() => !busy && setRejectOpen(false)} label="Reject GRN" className="max-w-[480px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-red-soft text-red"><TriangleAlert size={19} /></span>
            <div className="flex-1">
              <h2 className="text-[1.2rem] font-semibold">Reject {d.grn}?</h2>
              <p className="text-[0.86rem] text-ink-2">The record goes back to the receiving team and is not posted to accounting stock.</p>
            </div>
            <ModalClose onClick={() => setRejectOpen(false)} />
          </div>
          <label className="mt-4 block text-[0.86rem] font-semibold">
            Reason
            <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} className="mt-2 w-full rounded-lg border border-line bg-surface-2 px-3 py-2 font-normal outline-none focus:border-brand" />
          </label>
          <div className="mt-5 flex justify-end gap-2.5">
            <InvBtn onClick={() => setRejectOpen(false)} disabled={busy}>Cancel</InvBtn>
            <InvBtn variant="outline-red" onClick={() => decide('Rejected')} disabled={busy || !reason.trim()}>
              <X size={15} /> Reject GRN
            </InvBtn>
          </div>
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} label="Document preview" className="max-w-[640px]">
        <div className="p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-md bg-red text-[0.6rem] font-bold text-white">PDF</span>
            <h2 className="flex-1 truncate text-[1.1rem] font-semibold">{preview === 'invoice' ? d.documents[0]!.name : preview}</h2>
            <ModalClose onClick={() => setPreview(null)} />
          </div>
          <div className="mt-4">{invoicePreview(true)}</div>
          <div className="mt-5 flex justify-end">
            <InvBtn variant="orange" onClick={() => downloadDoc(preview === 'invoice' ? d.documents[0]!.name : preview ?? '')}>
              <Download size={15} /> Download
            </InvBtn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
