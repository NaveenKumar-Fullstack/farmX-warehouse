'use client';
import {useEffect, useMemo, useState} from 'react';
import {CheckCircle2, CircleAlert, CircleX, Clock3, FileDown, Filter, History, Loader2, Printer, QrCode, RotateCcw, RotateCw, ScanLine, Search, Square, CheckSquare, X} from 'lucide-react';
import {SampleFooter, downloadCsv} from '@/components/inbound/InboundParts';
import {FormModal} from '@/components/inbound/GateKit';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {QR_FOOTER, QrDialog, QrHeader, QrPager, QrSelect, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Badge, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import type {PrintedLabel} from '@/mocks/qr.mock';
import {qrRepository} from '@/repositories/qr.repository';
import {toast} from '@/store';

type Tab = 'queue' | 'verified' | 'invalid' | 'reprinted';
const PAGE = 5;
const day = (s: string) => s.split(',')[0]!;

/** Figma W7.06 "Printed Label Details": scan, verify and reprint printed labels. */
export default function PrintedLabelsPage() {
  const res = useResource(qrRepository.printed);
  const [tab, setTab] = useState<Tab>('queue');
  const [q, setQ] = useState('');
  const [cnF, setCnF] = useState('');
  const [prodF, setProdF] = useState('');
  const [dayF, setDayF] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<string[]>([]);
  const [selId, setSelId] = useState('QR-DAP-0007848');
  const [scan, setScan] = useState('QR-DAP-0007848');
  const [scanning, setScanning] = useState(false);
  const [dialog, setDialog] = useState<null | {kind: 'invalid'; id: string; reason: string} | {kind: 'confirm'} | {kind: 'done'; no: number} | {kind: 'history'}>(null);
  const [reprinting, setReprinting] = useState(false);
  const [dup, setDup] = useState(false);
  const items = useMemo(() => res.data?.items ?? [], [res.data]);

  useEffect(() => setPage(1), [tab, q, cnF, prodF, dayF]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return items.filter(
      l =>
        (tab === 'queue' || (tab === 'verified' && l.status === 'Verified') || (tab === 'invalid' && l.status === 'Invalid') || (tab === 'reprinted' && l.reprints > 0)) &&
        (!cnF || l.cn === cnF) &&
        (!prodF || l.product === prodF) &&
        (!dayF || day(l.printedAt) === dayF) &&
        (!n || `${l.id} ${l.batch} ${l.sku} ${l.cn}`.toLowerCase().includes(n)),
    );
  }, [items, tab, q, cnF, prodF, dayF]);

  if (res.status === 'error' && !res.data) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;

  const sel = items.find(l => l.id === selId) ?? null;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const n = {total: items.length, verified: items.filter(l => l.status === 'Verified').length, invalid: items.filter(l => l.status === 'Invalid').length, reprinted: items.filter(l => l.reprints > 0).length, pending: items.filter(l => l.status === 'Printed').length};
  const kpis = [
    {label: 'Total Labels', value: n.total, icon: Printer, tone: 'bg-orange-soft text-[#d9480f]'},
    {label: 'Verified', value: n.verified, icon: CheckCircle2, tone: 'bg-green-soft text-green'},
    {label: 'Invalid Scans', value: n.invalid, icon: CircleX, tone: 'bg-red-soft text-red'},
    {label: 'Reprinted', value: n.reprinted, icon: RotateCcw, tone: 'bg-blue-soft text-blue'},
    {label: 'Pending Validation', value: n.pending, icon: ScanLine, tone: 'bg-[#f3e8ff] text-[#7e22ce]'},
  ];
  const pageAll = shown.length > 0 && shown.every(l => checked.includes(l.id));

  const validate = async (code = scan) => {
    setScanning(true);
    try {
      const r = await qrRepository.validate(code);
      if (r.label) setSelId(r.label.id);
      res.retry();
      if (r.ok) toast.success('Label verified', `${r.label!.id} matches ${r.label!.cn}`);
      else setDialog({kind: 'invalid', id: code.trim().toUpperCase(), reason: r.reason});
    } catch (e) {
      toast.error('Scan not validated', (e as Error).message);
    } finally {
      setScanning(false);
    }
  };
  const reprint = async () => {
    if (!sel) return;
    setReprinting(true);
    try {
      const l = await qrRepository.reprint(sel.id);
      res.retry();
      setDialog({kind: 'done', no: l.reprints});
    } catch (e) {
      toast.error('Reprint failed', (e as Error).message);
      setDialog(null);
    } finally {
      setReprinting(false);
    }
  };
  const logRows = (list: PrintedLabel[]) => list.flatMap(l => l.history.map(h => [l.id, l.cn, l.batch, h.label, h.at, h.status, l.printedBy]));
  const exportLog = () => {
    const list = checked.length ? items.filter(l => checked.includes(l.id)) : rows;
    downloadCsv('qr-print-log', ['QR ID', 'Consignment', 'Batch', 'Event', 'Time', 'Status', 'Printed by'], logRows(list));
    toast.success('Log exported', `${list.length} labels`);
  };
  const printLog = () => {
    const list = checked.length ? items.filter(l => checked.includes(l.id)) : rows;
    downloadBlob(
      makePdf([{text: 'QR print log', size: 16, bold: true}, {text: `${list.length} labels · generated ${new Date().toLocaleString('en-IN')}`, size: 9, color: [0.42, 0.45, 0.5]}, {rule: true}, ...logRows(list).map(r => ({text: `${r[0]}  ${r[3]}  ${r[4]}`, right: String(r[5]), size: 9}))]),
      'qr-print-log.pdf',
    );
  };

  return (
    <div className="rise space-y-5">
      <RelatedActions actions={[{label: 'Invalid / duplicate QR', onClick: () => setDup(true)}]} />
      <QrHeader icon={QrCode} title="Printed Label Details" crumb="Printed Label Details (W7.06)" subtitle="Scan, verify and manage printed labels with reprint and history.">
        <button onClick={exportLog} className={qrBtn}>
          <FileDown size={16} /> Export Log
        </button>
        <button onClick={printLog} className={qrBtn}>
          <Printer size={16} /> Print Log
        </button>
        <button onClick={() => setDialog({kind: 'confirm'})} disabled={!sel} className={qrPrimary}>
          <RotateCcw size={16} /> Reprint Label
        </button>
      </QrHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map(k => (
          <div key={k.label} className={cn(qrCard, 'flex items-center gap-3 p-4')}>
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', k.tone)}>
              <k.icon size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-[1.3rem] leading-tight font-semibold">{fmt(k.value)}</p>
              <p className="truncate text-[0.8rem] text-ink-2">{k.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.75fr_1fr] xl:items-start [&>*]:min-w-0">
        <section className={cn(qrCard, 'space-y-4 p-4')}>
          <QrTabs<Tab>
            tabs={[
              {id: 'queue', label: 'Printed Queue', count: n.total},
              {id: 'verified', label: 'Verified', count: n.verified},
              {id: 'invalid', label: 'Invalid', count: n.invalid},
              {id: 'reprinted', label: 'Reprinted', count: n.reprinted},
            ]}
            value={tab}
            onChange={setTab}
          />
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex h-10 min-w-0 flex-[1_1_200px] items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
              <Search size={16} className="shrink-0 text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by QR ID, batch, SKU..." aria-label="Search printed labels" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
            </label>
            {showFilters ? (
              <>
                <QrSelect label="Consignment" value={cnF} onChange={setCnF} options={[{value: '', label: 'All Consignments'}, ...new Set(items.map(l => l.cn))]} className="flex-[1_1_140px]" />
                <QrSelect label="Product" value={prodF} onChange={setProdF} options={[{value: '', label: 'All Products'}, ...new Set(items.map(l => l.product))]} className="flex-[1_1_140px]" />
                <QrSelect label="Print date" value={dayF} onChange={setDayF} options={[{value: '', label: 'All dates'}, ...new Set(items.map(l => day(l.printedAt)))]} className="flex-[1_1_120px]" />
              </>
            ) : null}
            <span className="flex gap-2">
              <button onClick={() => setShowFilters(s => !s)} aria-pressed={showFilters} aria-label={showFilters ? 'Hide filters' : 'Show filters'} className={cn('grid size-10 place-items-center rounded-full border', showFilters ? 'border-[#d9480f] text-[#d9480f]' : 'border-line')}>
                <Filter size={16} />
              </button>
              <button onClick={() => {
                  setQ('');
                  setCnF('');
                  setProdF('');
                  setDayF('');
                  res.retry();
                }} aria-label="Reset and refresh" className="grid size-10 place-items-center rounded-full border border-line hover:border-[#d9480f]">
                <RotateCw size={16} />
              </button>
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-line">
            {shown.length ? (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[0.86rem]">
                  <thead className="bg-surface-2 text-[0.84rem] font-semibold">
                    <tr>
                      <th className="w-12 px-4 py-3.5">
                        <button onClick={() => setChecked(s => (pageAll ? s.filter(x => !shown.some(l => l.id === x)) : [...new Set([...s, ...shown.map(l => l.id)])]))} aria-label="Select page">
                          {pageAll ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                        </button>
                      </th>
                      <th className="px-3 py-3.5">QR ID</th>
                      <th className="px-3 py-3.5">Consignment (CN)</th>
                      <th className="px-3 py-3.5">Product / SKU</th>
                      <th className="px-3 py-3.5">Batch</th>
                      <th className="px-3 py-3.5">Print Time</th>
                      <th className="px-3 py-3.5">Scan Status</th>
                      <th className="px-3 py-3.5 text-center">Reprint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shown.map(l => {
                      const on = checked.includes(l.id);
                      const active = l.id === selId;
                      return (
                        <tr key={l.id} onClick={() => setSelId(l.id)} aria-selected={active} className={cn('cursor-pointer transition', active ? (l.status === 'Invalid' ? 'bg-red-soft/50' : 'bg-orange-soft/40') : 'hover:bg-surface-2')}>
                          <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
                            <button onClick={() => setChecked(s => (on ? s.filter(x => x !== l.id) : [...s, l.id]))} aria-label={`Select ${l.id}`} aria-pressed={on}>
                              {on ? <CheckSquare size={18} className="text-[#d9480f]" /> : <Square size={18} className="text-ink-3" />}
                            </button>
                          </td>
                          <td className={cn('px-3 py-3.5 font-mono', l.status === 'Invalid' && active && 'text-red')}>{l.id}</td>
                          <td className="px-3 py-3.5 font-mono">{l.cn}</td>
                          <td className="px-3 py-3.5">
                            {l.product.replace(/ \(.*\)$/, '')}
                            <span className="block font-mono text-[0.74rem] text-ink-2">SKU: {l.sku}</span>
                          </td>
                          <td className="px-3 py-3.5 font-mono">{l.batch}</td>
                          <td className="px-3 py-3.5 text-[0.82rem]">{l.printedAt}</td>
                          <td className="px-3 py-3.5">
                            <Badge tone={l.status === 'Verified' ? 'green' : l.status === 'Invalid' ? 'red' : 'blue'}>
                              {l.status === 'Verified' ? <CheckCircle2 size={12} /> : l.status === 'Invalid' ? <CircleX size={12} /> : <Printer size={12} />} {l.status}
                            </Badge>
                          </td>
                          <td className="px-3 py-3.5 text-center">{l.reprints}</td>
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[0.86rem] text-ink-2">
              Showing {rows.length ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, rows.length)}` : 0} of {rows.length} labels
            </p>
            <QrPager page={page} pages={pages} onPage={setPage} />
          </div>
        </section>

        <div className="space-y-5">
          <section className={cn(qrCard, 'p-4 sm:p-5')}>
            <h2 className="flex items-center gap-2 text-[1.1rem] font-semibold">
              <QrCode size={18} className="text-[#d9480f]" /> Scan &amp; Validate Label
            </h2>
            <label className="mt-3 flex h-11 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
              <ScanLine size={16} className="text-ink-3" />
              <input value={scan} onChange={e => setScan(e.target.value)} onKeyDown={e => e.key === 'Enter' && validate()} placeholder="Scan or type QR ID" aria-label="QR ID to validate" className="min-w-0 flex-1 bg-transparent font-mono text-[0.92rem] outline-none" />
              {scan ? (
                <button onClick={() => setScan('')} aria-label="Clear scan" className="text-ink-3 hover:text-ink">
                  <X size={16} />
                </button>
              ) : null}
            </label>
            <button onClick={() => validate()} disabled={scanning || !scan.trim()} className={cn(qrPrimary, 'mt-3 h-11 w-full')}>
              {scanning ? <Loader2 size={16} className="animate-spin" /> : null} Validate Scan
            </button>
          </section>

          <section className={cn(qrCard, 'p-4 sm:p-5')}>
            {sel ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="flex-1 text-[1.1rem] font-semibold">Selected Label Details</h2>
                  <Badge tone={sel.status === 'Verified' ? 'green' : sel.status === 'Invalid' ? 'red' : 'blue'}>{sel.status === 'Invalid' ? 'Invalid Scan' : sel.status === 'Verified' ? 'Verified' : 'Pending validation'}</Badge>
                </div>
                <dl className="mt-4 space-y-2.5 text-[0.9rem]">
                  {(
                    [
                      ['QR ID', sel.id, true],
                      ['Consignment (CN)', sel.cn, true],
                      ['Product', sel.product],
                      ['Batch', sel.batch, true],
                      ['Printed On', sel.printedAt],
                      ['Printed By', sel.printedBy],
                    ] as const
                  ).map(([k, v, mono]) => (
                    <div key={k} className="flex justify-between gap-4">
                      <dt className="text-ink-2">{k}</dt>
                      <dd className={cn('text-right', mono && 'font-mono')}>{v}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-4">
                    <dt className="text-ink-2">Scan Result</dt>
                    <dd className={cn('text-right font-semibold', sel.status === 'Invalid' ? 'text-red' : sel.status === 'Verified' ? 'text-green' : 'text-ink-2')}>{sel.status === 'Invalid' ? `Invalid – ${sel.reason ?? 'Label deactivated'}` : sel.status === 'Verified' ? 'Verified' : 'Not scanned yet'}</dd>
                  </div>
                </dl>
                {sel.status === 'Invalid' ? (
                  <div className="mt-4 flex gap-2 rounded-xl border border-red/30 bg-red-soft px-3 py-3 text-[0.82rem] text-red">
                    <CircleAlert size={16} className="mt-0.5 shrink-0" />
                    <p>
                      <b className="block">Invalid Scan</b>
                      This QR is not active or does not match the selected consignment. Please reprint or verify.
                    </p>
                  </div>
                ) : null}
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button onClick={() => setDialog({kind: 'history'})} className={cn(qrBtn, 'h-11')}>
                    View History
                  </button>
                  <button onClick={() => setDialog({kind: 'confirm'})} className={cn(qrPrimary, 'h-11')}>
                    Reprint Label
                  </button>
                </div>
              </>
            ) : (
              <EmptyState title="No label selected" body="Pick a row or scan a QR to see its details." />
            )}
          </section>
        </div>
      </div>
      <FormModal
        open={dup}
        onClose={() => setDup(false)}
        title="Duplicate / invalid QR"
        desc="This label is already registered or does not match the selected receipt."
        fields={[
          {label: 'Scanned QR', value: 'FX-U-B2408-0001', edit: true},
          {label: 'Expected batch', value: 'B2408 · CN-2026-0048'},
          {label: 'Result', value: 'Blocked · verify identity and rescan'},
        ]}
        primary="Retry scan"
        onPrimary={v => {
          const code = v[0].trim().toUpperCase();
          if (!code) return toast.error('Enter the scanned QR', 'Scan the label again or type its ID.');
          setDup(false);
          setScan(code);
          void validate(code);
        }}
      />
      <SampleFooter text={QR_FOOTER} />

      <QrDialog
        open={dialog?.kind === 'invalid'}
        onClose={() => setDialog(null)}
        icon={CircleX}
        tone="red"
        title="Invalid Scan"
        actions={
          <>
            <button onClick={() => setDialog(null)} className={cn(qrBtn, 'h-9')}>
              Cancel
            </button>
            <button onClick={() => {
              if (items.some(l => dialog?.kind === 'invalid' && l.id === dialog.id)) return setDialog({kind: 'confirm'});
              setDialog(null);
              toast.error('Cannot reprint', 'This QR is not a FarmX label.');
            }} className={cn(qrPrimary, 'h-9')}>
              Reprint Label
            </button>
          </>
        }>
        {dialog?.kind === 'invalid' ? (
          <>
            <span className="font-mono">{dialog.id}</span> is not valid for this consignment or has already been deactivated ({dialog.reason}).
          </>
        ) : null}
      </QrDialog>
      <QrDialog
        open={dialog?.kind === 'confirm'}
        onClose={() => !reprinting && setDialog(null)}
        icon={Printer}
        tone="orange"
        title="Confirm Reprint"
        actions={
          <>
            <button onClick={() => setDialog(null)} disabled={reprinting} className={cn(qrBtn, 'h-9')}>
              Cancel
            </button>
            <button onClick={reprint} disabled={reprinting} className={cn(qrPrimary, 'h-9')}>
              {reprinting ? <Loader2 size={15} className="animate-spin" /> : null} Yes, Reprint
            </button>
          </>
        }>
        Do you want to reprint the label for <span className="font-mono">{sel?.id}</span>?
      </QrDialog>
      <QrDialog
        open={dialog?.kind === 'done'}
        onClose={() => setDialog(null)}
        icon={CheckCircle2}
        tone="green"
        title="Label Reprinted Successfully"
        actions={
          <>
            <button onClick={() => setDialog({kind: 'history'})} className={cn(qrPrimary, 'h-9')}>
              View Print Log
            </button>
            <button onClick={() => setDialog(null)} className={cn(qrBtn, 'h-9')}>
              Close
            </button>
          </>
        }>
        QR label <span className="font-mono">{sel?.id}</span> has been reprinted. Reprint No.: {dialog?.kind === 'done' ? dialog.no : ''}
      </QrDialog>
      <QrDialog open={dialog?.kind === 'history'} onClose={() => setDialog(null)} icon={History} tone="orange" title="Reprint History" actions={<button onClick={() => setDialog(null)} className={cn(qrBtn, 'h-9')}>Close</button>}>
        <ul className="divide-y divide-line">
          {sel?.history.map(h => (
            <li key={h.label + h.at} className="flex items-center justify-between gap-3 py-2 text-[0.86rem]">
              <span>
                {h.label} · {h.at}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-green">
                <Clock3 size={13} /> {h.status}
              </span>
            </li>
          ))}
        </ul>
      </QrDialog>
    </div>
  );
}
