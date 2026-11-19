'use client';
import {useParams} from 'next/navigation';
import {Check, Download, Printer, QrCode} from 'lucide-react';
import {BackLink, PhotoThumb} from '@/components/receiving/RecvParts';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf, printHtml} from '@/lib/pdf';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

export default function ReceiptDetailsPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => warehouseRepository.receiving.receipt(id), [id]);
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const r = res.data;
  if (!r) return <PageSkeleton />;
  const received = r.status === 'Received';
  const fields: [string, string][] = [
    ['Shipment ID', r.id],
    ['PO Number', r.po],
    ['Vendor', r.vendor],
    ['Consignment No.', r.cn ?? 'Pending'],
    ['Receipt Date', r.receiptDate ?? '—'],
    ['Vehicle', r.vehicle],
  ];
  const showDamaged = (r.damaged ?? 0) > 0;

  const pdf = () => {
    downloadBlob(
      makePdf([
        {text: 'FarmX Goods Receipt', size: 18, bold: true},
        {text: `${r.cn ?? ''}  -  ${r.receiptDate ?? ''}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...fields.map(([k, v]) => ({text: k, right: v})),
        {rule: true},
        ...r.items.map(i => ({text: `${i.sku} ${i.name} (${i.batch})`, right: `${fmt(i.received)} / ${fmt(i.expected)}`})),
        ...(showDamaged ? [{text: 'Damaged (to quarantine)', right: String(r.damaged), bold: true}] : []),
      ]),
      `receipt-${r.cn ?? r.id}.pdf`,
    );
    toast.success('PDF downloaded');
  };
  const print = () =>
    printHtml(
      `Receipt ${r.cn}`,
      `<div class="bar"></div><h1>Goods Receipt ${r.cn ?? ''}</h1><p class="muted">${r.vendor} · ${r.po} · ${r.receiptDate ?? ''}</p><table>${r.items
        .map(i => `<tr><td>${i.sku} — ${i.name} (${i.batch})</td><td>${fmt(i.received)} / ${fmt(i.expected)}</td></tr>`)
        .join('')}</table>`,
    ) || toast.error('Pop-up blocked', 'Allow pop-ups to print.');

  return (
    <div className="rise space-y-5">
      <BackLink href="/receiving?tab=received" label="Back to receiving" />
      <section className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-8">
        <div className="flex flex-wrap items-center gap-3 border-b border-line pb-5">
          <h1 className="flex-1 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight">Receipt Details</h1>
          <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[0.86rem] font-semibold', received ? 'border-green/30 bg-green-soft text-green' : 'border-amber/30 bg-amber-soft text-amber')}>
            {received ? <Check size={15} /> : null} {received ? 'Received' : 'Pending receiving'}
          </span>
        </div>
        <dl className="grid gap-x-10 gap-y-4 border-b border-line py-6 sm:grid-cols-2">
          {fields.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[130px_12px_1fr] text-[0.95rem]">
              <dt className="text-ink-2">{k}</dt>
              <span className="text-ink-3">:</span>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <h2 className="mt-6 mb-4 text-[1.05rem] font-semibold">Received Items</h2>
        <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[560px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-5 py-4 text-center">#</th>
                <th className="px-5 py-4">SKU / Product</th>
                <th className="px-5 py-4">Batch</th>
                <th className="px-5 py-4 text-right">Expected Qty</th>
                <th className="px-5 py-4 text-right">Received Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {r.items.map((i, k) => (
                <tr key={i.sku}>
                  <td className="px-5 py-4 text-center text-ink-3">{k + 1}</td>
                  <td className="px-5 py-4">
                    <span className="block font-semibold">{i.sku}</span>
                    <span className="text-[0.82rem] text-ink-2">({i.name})</span>
                  </td>
                  <td className="px-5 py-4 font-mono text-[0.86rem]">{i.batch || '—'}</td>
                  <td className="px-5 py-4 text-right">{fmt(i.expected)}</td>
                  <td className={cn('px-5 py-4 text-right font-bold', i.received !== i.expected && 'text-amber')}>{received ? fmt(i.received) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {showDamaged || r.remarks || r.photos?.length ? (
          <div className="mt-5 grid gap-4 rounded-xl bg-surface-2 p-4 sm:grid-cols-[auto_1fr]">
            <div className="flex gap-2">
              {r.photos?.map(p => (
                <PhotoThumb key={p.id} p={p} className="size-20 rounded-lg" />
              ))}
            </div>
            <div className="text-[0.9rem]">
              {showDamaged ? <p className="font-semibold text-red">{r.damaged} units damaged — moved to Quarantine</p> : null}
              {r.remarks ? <p className="mt-1 text-ink-2">{r.remarks}</p> : null}
            </div>
          </div>
        ) : null}
        {received ? (
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={print}>
              <Printer size={16} /> Print
            </Button>
            <Button variant="outline" onClick={pdf}>
              <Download size={16} /> PDF
            </Button>
            <Button href="/qr-label">
              <QrCode size={16} /> QR Labels
            </Button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
