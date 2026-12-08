'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {Boxes, CheckSquare, FileInput, Printer, QrCode, ScanQrCode, Search, Square} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {SampleFooter} from '@/components/inbound/InboundParts';
import {QR_FOOTER, QrHeader, QrPager, QrSelect, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {QrCnStatus, QrConsignment} from '@/mocks/qr.mock';
import {qrRepository, totalQty} from '@/repositories/qr.repository';
import {toast} from '@/store';

const PAGE = 5;
const TABS: {id: QrCnStatus; label: string}[] = [
  {id: 'Pending', label: 'Pending'},
  {id: 'In Progress', label: 'In Progress'},
  {id: 'Completed', label: 'Completed'},
];
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const ALL = '';

/** Figma W7.01 "QR Label Queue": received consignments awaiting QR labels. */
export default function QrQueuePage() {
  const router = useRouter();
  const res = useResource(qrRepository.queue);
  const [tab, setTab] = useState<QrCnStatus>('Pending');
  const [q, setQ] = useState('');
  const [cnF, setCnF] = useState(ALL);
  const [prodF, setProdF] = useState(ALL);
  const [vendorF, setVendorF] = useState(ALL);
  const [dateF, setDateF] = useState(ALL);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [imp, setImp] = useState<{cn: string; err: string; busy: boolean; options: string[]} | null>(null);
  const items = useMemo(() => res.data?.items ?? [], [res.data]);

  useEffect(() => setPage(1), [tab, q, cnF, prodF, vendorF, dateF]);
  const opts = useMemo(() => {
    const u = (f: (c: QrConsignment) => string) => [...new Set(items.map(f))];
    return {cns: u(c => c.cn), products: u(c => c.product), vendors: u(c => c.vendor), dates: u(c => c.receivedOn).sort().reverse()};
  }, [items]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items.filter(
      c =>
        c.status === tab &&
        (!cnF || c.cn === cnF) &&
        (!prodF || c.product === prodF) &&
        (!vendorF || c.vendor === vendorF) &&
        (!dateF || c.receivedOn === dateF) &&
        (!n || `${c.cn} ${c.po} ${c.product} ${c.batch} ${c.products.map(p => p.sku).join(' ')}`.toLowerCase().includes(n)),
    );
  }, [items, tab, q, cnF, prodF, vendorF, dateF]);

  if (res.status === 'error' && !res.data) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const count = (s: QrCnStatus) => items.filter(c => c.status === s).length;
  const kpis = [
    {label: 'Pending Consignments', value: count('Pending'), icon: Boxes, tone: 'bg-orange-soft text-[#d9480f]'},
    {label: 'Labels Generated', value: count('In Progress') + count('Completed'), icon: QrCode, tone: 'bg-green-soft text-green'},
    {label: 'Printed', value: items.filter(c => c.printed).length, icon: Printer, tone: 'bg-blue-soft text-blue'},
    {label: 'Total Units', value: items.reduce((t, c) => t + totalQty(c), 0), icon: ScanQrCode, tone: 'bg-[#f3e8ff] text-[#7e22ce]'},
  ];
  const picked = items.filter(c => sel.includes(c.cn));
  const pickedUnits = picked.reduce((t, c) => t + totalQty(c), 0);
  const pageAll = shown.length > 0 && shown.every(c => sel.includes(c.cn));
  const toggle = (cn: string) => setSel(s => (s.includes(cn) ? s.filter(x => x !== cn) : [...s, cn]));

  const generate = () => {
    const first = picked.find(c => c.status !== 'Completed') ?? items.find(c => c.status === 'Pending');
    if (!first) return toast.info('Nothing to label', 'Every consignment already has QR labels.');
    if (picked.length > 1) toast.info('One consignment at a time', `Starting with ${first.cn}. The others stay selected in the queue.`);
    router.push(`/qr-label/hierarchy?cn=${first.cn}`);
  };
  const print = () => {
    const pending = picked.filter(c => c.status === 'Pending');
    if (pending.length) return toast.error('Generate labels first', `${pending.map(c => c.cn).join(', ')} ${pending.length > 1 ? 'have' : 'has'} no QR labels yet.`);
    router.push('/qr-label/print');
  };
  const openImport = async () => setImp({cn: '', err: '', busy: false, options: await qrRepository.importable()});
  const doImport = async () => {
    if (!imp) return;
    setImp({...imp, busy: true, err: ''});
    try {
      const c = await qrRepository.importCn(imp.cn);
      setImp(null);
      setTab('Pending');
      res.retry();
      toast.success('Consignment imported', `${c.cn} · ${c.vendor} · ${fmt(totalQty(c))} ${c.uom.toLowerCase()}`);
    } catch (e) {
      setImp(m => m && {...m, busy: false, err: (e as Error).message});
    }
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={QrCode} title="QR Label Queue" subtitle="View received consignments awaiting QR labels and start label generation.">
        <button onClick={openImport} className={qrBtn}>
          <FileInput size={16} /> Import CN
        </button>
        <button onClick={generate} className={qrPrimary}>
          Generate QR Labels
        </button>
      </QrHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className={cn(qrCard, 'flex items-center gap-4 p-4 sm:p-5')}>
            <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', k.tone)}>
              <k.icon size={22} />
            </span>
            <div className="min-w-0">
              <p className="text-[clamp(1.5rem,2.6vw,2rem)] leading-none font-semibold tracking-tight">{k.value < 100 ? String(k.value).padStart(2, '0') : fmt(k.value)}</p>
              <p className="mt-1 text-[0.86rem] text-ink-2">{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <QrTabs tabs={TABS.map(t => ({...t, count: count(t.id)}))} value={tab} onChange={setTab} />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr] [&>*]:min-w-0">
          <label className="flex h-10 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
            <Search size={16} className="shrink-0 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by CN, PO, SKU or product..." aria-label="Search consignments" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <QrSelect label="Consignment" value={cnF} onChange={setCnF} options={[{value: ALL, label: 'Select CN'}, ...opts.cns]} />
          <QrSelect label="Product" value={prodF} onChange={setProdF} options={[{value: ALL, label: 'All Products'}, ...opts.products]} />
          <QrSelect label="Vendor" value={vendorF} onChange={setVendorF} options={[{value: ALL, label: 'All Vendors'}, ...opts.vendors]} />
          <QrSelect label="Received date" value={dateF} onChange={setDateF} options={[{value: ALL, label: `${dmy(opts.dates.at(-1) ?? '2026-11-01')} – ${dmy(opts.dates[0] ?? '2026-11-16')}`}, ...opts.dates.map(d => ({value: d, label: dmy(d)}))]} />
        </div>

        <div className="overflow-hidden rounded-xl border border-line">
          {shown.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                  <tr>
                    <th className="w-12 px-4 py-3.5">
                      <button onClick={() => setSel(s => (pageAll ? s.filter(x => !shown.some(c => c.cn === x)) : [...new Set([...s, ...shown.map(c => c.cn)])]))} aria-label="Select page">
                        {pageAll ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                      </button>
                    </th>
                    <th className="px-3 py-3.5">Consignment (CN)</th>
                    <th className="px-3 py-3.5">PO No.</th>
                    <th className="px-3 py-3.5">Vendor</th>
                    <th className="px-3 py-3.5">Products</th>
                    <th className="px-3 py-3.5">Batch</th>
                    <th className="px-3 py-3.5">Total Qty</th>
                    <th className="px-3 py-3.5">Packaging</th>
                    <th className="px-3 py-3.5">Label Status</th>
                    <th className="px-3 py-3.5">QR Labels</th>
                    <th className="px-3 py-3.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map(c => {
                    const on = sel.includes(c.cn);
                    const qty = totalQty(c);
                    return (
                      <tr key={c.cn} className={cn('transition', on ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                        <td className="px-4 py-4">
                          <button onClick={() => toggle(c.cn)} aria-label={`Select ${c.cn}`} aria-pressed={on}>
                            {on ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                          </button>
                        </td>
                        <td className="px-3 py-4">
                          <span className="block font-mono font-medium text-[#0f6b4f] dark:text-green">{c.cn}</span>
                          <span className="text-[0.78rem] text-ink-2">
                            {c.products.length} Product{c.products.length > 1 ? 's' : ''}
                          </span>
                        </td>
                        <td className="px-3 py-4 font-mono">{c.po}</td>
                        <td className="max-w-[120px] px-3 py-4">{c.vendor}</td>
                        <td className="max-w-[130px] px-3 py-4">
                          {c.product}
                          {c.spec ? <span className="block font-mono text-[0.72rem] text-ink-2">{c.spec}</span> : null}
                        </td>
                        <td className="px-3 py-4 font-mono text-[0.84rem]">{c.batch}</td>
                        <td className="px-3 py-4">
                          {fmt(qty)} {c.uom}
                        </td>
                        <td className="px-3 py-4 text-[0.82rem] text-[#c2410c] dark:text-orange">{c.packaging}</td>
                        <td className="px-3 py-4">
                          <Badge tone={c.status === 'Pending' ? 'amber' : c.status === 'In Progress' ? 'blue' : 'green'}>{c.status === 'Completed' && c.printed ? 'Printed' : c.status}</Badge>
                        </td>
                        <td className="px-3 py-4 font-semibold">{fmt(qty)}</td>
                        <td className="px-3 py-4">
                          {c.status === 'Pending' ? (
                            <Link href={`/qr-label/hierarchy?cn=${c.cn}`} className="inline-flex h-8 items-center rounded-md border border-red px-3 text-[0.82rem] font-medium whitespace-nowrap text-red hover:bg-red-soft">
                              Generate QR
                            </Link>
                          ) : (
                            <Link href={`/qr-label/labels?cn=${c.cn}`} className="inline-flex h-8 items-center rounded-md border border-line-strong px-3 text-[0.82rem] font-medium whitespace-nowrap hover:border-[#d9480f]">
                              View /Print
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title={items.some(c => c.status === tab) ? 'Nothing matches' : `No ${tab.toLowerCase()} consignments`} body={items.some(c => c.status === tab) ? 'Clear the search or filters.' : 'Received consignments appear here for labelling.'} />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[0.86rem] text-ink-2">
            Showing {rows.length ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, rows.length)}` : 0} of {rows.length} consignments
          </p>
          <QrPager page={page} pages={pages} onPage={setPage} />
        </div>

        {picked.length ? (
          <div className="rise flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-line px-4 py-3 text-[0.9rem]">
            <span className="flex items-center gap-2 font-semibold">
              <span className="size-2 rounded-full bg-red" /> {picked.length} consignment{picked.length > 1 ? 's' : ''} selected
            </span>
            <span className="hidden h-5 w-px bg-line-strong sm:block" />
            <span>{picked.reduce((t, c) => t + c.products.length, 0)} Products</span>
            <span className="hidden h-5 w-px bg-line-strong sm:block" />
            <span>
              {fmt(pickedUnits)} {picked[0]!.uom}
            </span>
            <span className="hidden h-5 w-px bg-line-strong sm:block" />
            <span className="font-semibold text-red">{fmt(pickedUnits)} Labels (Estimated)</span>
            <span className="flex-1" />
            <button onClick={() => setSel([])} className="h-9 rounded-md border border-line px-3 text-[0.84rem] hover:border-[#d9480f]">
              Clear Selection
            </button>
            <button onClick={generate} className="h-9 rounded-md bg-[#d9480f] px-4 text-[0.84rem] font-semibold text-white hover:brightness-110">
              Generate QR ({fmt(pickedUnits)})
            </button>
            <button onClick={print} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#d9480f] px-4 text-[0.84rem] font-semibold text-white hover:brightness-110">
              <Printer size={15} /> Print Labels
            </button>
          </div>
        ) : null}
      </section>
      <SampleFooter text={QR_FOOTER} />

      <FieldModal open={!!imp} title="Import consignment" sub="Add a received consignment (CN) to the QR label queue." primary="Import CN" onPrimary={doImport} onClose={() => setImp(null)} busy={imp?.busy} error={imp?.err} disabled={!imp?.cn.trim()}>
        <FlowField label="Consignment number" required>
          <input value={imp?.cn ?? ''} onChange={e => setImp(m => m && {...m, cn: e.target.value, err: ''})} onKeyDown={e => e.key === 'Enter' && doImport()} placeholder="CN-2026-0049" list="qr-importable" aria-label="Consignment number" className={fieldCls} autoFocus />
          <datalist id="qr-importable">
            {imp?.options.map(o => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </FlowField>
        <p className="text-[0.84rem] text-ink-2">{imp?.options.length ? `Received and not yet queued: ${imp.options.join(', ')}` : 'Every received consignment is already in the queue.'}</p>
      </FieldModal>
    </div>
  );
}
