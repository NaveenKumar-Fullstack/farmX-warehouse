'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {CheckCircle2, Clock3, Eye, FileDown, Filter, PackagePlus, Printer, QrCode, RotateCw, Search, Square, CheckSquare, Truck} from 'lucide-react';
import {SampleFooter, downloadCsv} from '@/components/inbound/InboundParts';
import {QR_FOOTER, QrHeader, QrImg, QrPager, QrSelect, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {LabelType} from '@/mocks/qr.mock';
import {qrRepository, type LabelRow} from '@/repositories/qr.repository';
import {toast} from '@/store';

type Tab = 'all' | LabelType;
const TYPE_TONE: Record<LabelType, 'purple' | 'blue' | 'amber' | 'orange'> = {Pallet: 'orange', Carton: 'purple', Case: 'blue', Unit: 'amber'};

function LabelsView() {
  const router = useRouter();
  const cn0 = useSearchParams().get('cn') ?? 'CN-2026-0048';
  const res = useResource(() => qrRepository.labels(cn0), [cn0]);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [prod, setProd] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [per, setPer] = useState(5);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [view, setView] = useState<LabelRow | null>(null);
  const d = res.data;

  useEffect(() => setPage(1), [tab, q, prod, type, status, per]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => (tab === 'all' || r.type === tab) && (!type || r.type === type) && (!prod || r.product === prod) && (!status || r.status === status) && (!n || `${r.id} ${r.code} ${r.sku} ${r.batch}`.toLowerCase().includes(n)));
  }, [d, tab, q, prod, type, status]);

  if (res.status === 'error' && !d) {
    return (
      <div className="rise space-y-5">
        <QrHeader icon={QrCode} title="Generated Labels" subtitle="View generated QR labels with product mapping and details." />
        <ErrorState error={res.error} onRetry={res.retry} />
      </div>
    );
  }
  if (!d) return <PageSkeleton />;
  const {run} = d;
  const counts = run.counts;
  const total = d.rows.length;
  const types = (['Pallet', 'Carton', 'Case', 'Unit'] as LabelType[]).filter(t => counts[t]);
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const shown = rows.slice((page - 1) * per, page * per);
  const pageAll = shown.length > 0 && shown.every(r => sel.includes(r.id));

  const exportManifest = () => {
    const list = sel.length ? d.rows.filter(r => sel.includes(r.id)) : rows;
    downloadCsv(`labels-${run.cn}`, ['Label ID', 'QR payload', 'Type', 'Product', 'SKU', 'Batch', 'Expiry', 'Qty per label', 'Status'], list.map(r => [r.id, r.code, r.type, r.product, r.sku, r.batch, r.expiry, r.qty, r.status]));
    toast.success('Manifest exported', `${fmt(list.length)} labels`);
  };

  return (
    <div className="rise space-y-5">
      <QrHeader icon={QrCode} title="Generated Labels" subtitle="View generated QR labels with product mapping and details.">
        <button onClick={exportManifest} className={qrBtn}>
          <FileDown size={16} /> Export Manifest
        </button>
        <button onClick={() => router.push('/qr-label/print')} className={qrBtn}>
          <Printer size={16} /> Print Labels
        </button>
        <button onClick={() => router.push(`/qr-label/hierarchy?cn=${run.cn}`)} className={qrPrimary}>
          <PackagePlus size={16} /> Generate More
        </button>
      </QrHeader>

      <div className={cn(qrCard, 'flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4')}>
        <span className="grid size-10 place-items-center rounded-lg border border-[#fed7aa] bg-[#fff7ed] text-[#d9480f]">
          <Truck size={19} />
        </span>
        <div className="min-w-0 sm:mr-4">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[1.1rem] font-medium">{run.cn}</span>
            <Badge tone="green">Labels Generated</Badge>
          </p>
          <p className="text-[0.8rem] text-ink-2">
            PO: {run.po} · Vendor: {run.vendor}
          </p>
        </div>
        {(
          [
            ['Products', run.products],
            ['Total Labels', total],
            ...types.map(t => [t, counts[t]!] as const),
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="border-line sm:border-l sm:pl-6">
            <p className="text-[0.76rem] text-ink-2">{k}</p>
            <p className="text-[1.2rem] font-semibold">{fmt(v)}</p>
          </div>
        ))}
        <span className="flex-1" />
        <div className="text-right">
          <p className="text-[0.76rem] text-ink-2">Generated On</p>
          <p className="font-medium">{run.generatedAt}</p>
        </div>
      </div>

      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <QrTabs<Tab> tabs={[{id: 'all', label: 'All Labels', count: total}, ...types.map(t => ({id: t, label: t, count: counts[t]}))]} value={tab} onChange={setTab} />
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex h-10 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
            <Search size={16} className="shrink-0 text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by QR ID, SKU, batch..." aria-label="Search labels" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          {showFilters ? (
            <>
              <QrSelect label="Product" value={prod} onChange={setProd} options={[{value: '', label: 'All Products'}, ...new Set(d.rows.map(r => r.product))]} className="flex-[1_1_150px]" />
              <QrSelect label="Label type" value={type} onChange={setType} options={[{value: '', label: 'All Label Type'}, ...types]} className="flex-[1_1_150px]" />
              <QrSelect label="Status" value={status} onChange={setStatus} options={[{value: '', label: 'All Status'}, 'Printed', 'Pending Print']} className="flex-[1_1_150px]" />
            </>
          ) : null}
          <span className="flex gap-2 sm:ml-auto">
            <button onClick={() => setShowFilters(s => !s)} aria-pressed={showFilters} aria-label={showFilters ? 'Hide filters' : 'Show filters'} className={cn('grid size-10 place-items-center rounded-full border', showFilters ? 'border-[#d9480f] text-[#d9480f]' : 'border-line')}>
              <Filter size={16} />
            </button>
            <button
              onClick={() => {
                setQ('');
                setProd('');
                setType('');
                setStatus('');
                res.retry();
              }}
              aria-label="Reset and refresh"
              className="grid size-10 place-items-center rounded-full border border-line hover:border-[#d9480f]">
              <RotateCw size={16} className={cn(res.status === 'loading' && 'animate-spin')} />
            </button>
          </span>
        </div>

        <div className="overflow-hidden rounded-xl border border-line">
          {shown.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                  <tr>
                    <th className="w-12 px-4 py-3.5">
                      <button onClick={() => setSel(s => (pageAll ? s.filter(x => !shown.some(r => r.id === x)) : [...new Set([...s, ...shown.map(r => r.id)])]))} aria-label="Select page">
                        {pageAll ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                      </button>
                    </th>
                    <th className="px-3 py-3.5">QR Code</th>
                    <th className="px-3 py-3.5">Label ID</th>
                    <th className="px-3 py-3.5">Product / SKU Mapping</th>
                    <th className="px-3 py-3.5">Batch</th>
                    <th className="px-3 py-3.5">Expiry</th>
                    <th className="px-3 py-3.5">Label Type</th>
                    <th className="px-3 py-3.5">Qty per Label</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map(r => {
                    const on = sel.includes(r.id);
                    return (
                      <tr key={r.id} className={cn(on ? 'bg-orange-soft/40' : 'hover:bg-surface-2')}>
                        <td className="px-4 py-3">
                          <button onClick={() => setSel(s => (on ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} aria-pressed={on}>
                            {on ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <span className="block size-10 rounded-md border border-line bg-white p-1">
                            <QrImg value={r.code} className="size-full" />
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono">
                          {r.id}
                          <span className="block text-[0.74rem] text-ink-2">{r.code}</span>
                        </td>
                        <td className="px-3 py-3">
                          <span className="block font-medium">{r.product}</span>
                          <span className="font-mono text-[0.76rem] text-ink-2">SKU: {r.sku}</span>
                        </td>
                        <td className="px-3 py-3 font-mono">{r.batch}</td>
                        <td className="px-3 py-3">{r.expiry}</td>
                        <td className="px-3 py-3">
                          <Badge tone={TYPE_TONE[r.type]} className="!rounded-full">
                            {r.type}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">{r.qty}</td>
                        <td className="px-3 py-3">
                          <Badge tone={r.status === 'Printed' ? 'green' : 'amber'}>
                            {r.status === 'Printed' ? <CheckCircle2 size={12} /> : <Clock3 size={12} />} {r.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button onClick={() => setView(r)} aria-label={`View ${r.id}`} className="inline-grid size-8 place-items-center rounded-md text-ink-2 hover:bg-muted hover:text-ink">
                            <Eye size={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="Nothing matches" body="Clear the search or filters." />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <p className="flex-1 text-[0.88rem] text-ink-2">
            Showing {rows.length ? `${(page - 1) * per + 1}–${Math.min(page * per, rows.length)}` : 0} of {fmt(rows.length)} labels{sel.length ? ` · ${sel.length} selected` : ''}
          </p>
          <span className="flex items-center gap-2 text-[0.84rem] text-ink-2">
            Rows per page
            <QrSelect label="Rows per page" value={String(per)} onChange={v => setPer(Number(v))} options={['5', '10', '20', '50']} className="w-20" />
          </span>
          <QrPager page={page} pages={pages} onPage={setPage} />
        </div>
      </section>
      <SampleFooter text={QR_FOOTER} />

      <Modal open={!!view} onClose={() => setView(null)} label={view?.id ?? 'Label'} className="max-w-[440px]">
        {view ? (
          <div className="p-5">
            <div className="flex items-center gap-3">
              <h2 className="flex-1 font-mono text-[1.05rem] font-semibold">{view.id}</h2>
              <ModalClose onClick={() => setView(null)} />
            </div>
            <span className="mx-auto mt-3 block size-44 rounded-xl border border-line bg-white p-3">
              <QrImg value={view.code} className="size-full" />
            </span>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[0.9rem]">
              {(
                [
                  ['QR payload', view.code],
                  ['Product', `${view.product} (${view.sku})`],
                  ['Batch', view.batch],
                  ['Expiry', view.expiry],
                  ['Label type', view.type],
                  ['Qty per label', view.qty],
                  ['Status', view.status],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

/** Figma W7.05 "Generated Labels". */
export default function GeneratedLabelsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LabelsView />
    </Suspense>
  );
}
