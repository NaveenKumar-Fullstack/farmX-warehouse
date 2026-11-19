'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {ArrowLeft, CheckCircle2, Printer, QrCode, ScanQrCode} from 'lucide-react';
import {QrPrinterArt} from '@/components/illustrations/scenes';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {printHtml} from '@/lib/pdf';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {QrLabelItem} from '@/types';

const MAX_LABELS = 200;
const PACKS = [1, 10, 50, 100];

/** QR payload: what a handheld reads when the label is scanned. */
const payload = (cn: string, it: QrLabelItem, serial: number) => JSON.stringify({cn, sku: it.sku, batch: it.batch, exp: it.exp, sn: serial});

function LabelDialog({cn: consignment, item, onClose, onPrinted}: {cn: string; item: QrLabelItem | null; onClose: () => void; onPrinted: (sku: string) => void}) {
  const [pack, setPack] = useState(10);
  const [svg, setSvg] = useState('');
  const count = item ? Math.min(Math.ceil(item.qty / pack), MAX_LABELS) : 0;

  useEffect(() => {
    if (!item) return;
    QRCode.toString(payload(consignment, item, 1), {type: 'svg', margin: 0, errorCorrectionLevel: 'M'}).then(setSvg);
  }, [item, consignment]);

  const print = async () => {
    if (!item) return;
    const labels = await Promise.all(
      Array.from({length: count}, async (_, i) => {
        const code = await QRCode.toString(payload(consignment, item, i + 1), {type: 'svg', margin: 0});
        const qty = i === count - 1 ? item.qty - pack * (count - 1) : pack;
        return `<div class="lbl"><div class="qr">${code}</div><div><b>${item.sku}</b><br>${item.name}<br>Batch ${item.batch} · EXP ${item.exp}<br>Qty ${qty} · ${consignment}<br><span class="sn">#${String(i + 1).padStart(3, '0')} of ${count}</span></div></div>`;
      }),
    );
    const ok = printHtml(
      `${item.sku} labels`,
      `<div class="grid">${labels.join('')}</div>`,
      '.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.lbl{display:flex;gap:10px;border:1px dashed #9ca3af;border-radius:6px;padding:8px;font-size:10px;line-height:1.35;break-inside:avoid}.qr{width:84px;height:84px;flex:none}.qr svg{width:100%;height:100%}.sn{color:#6b7280}',
    );
    if (!ok) return toast.error('Pop-up blocked', 'Allow pop-ups for this site to print labels.');
    onPrinted(item.sku);
  };

  return (
    <Modal open={!!item} onClose={onClose} label="Generate QR labels" className="max-w-[560px]">
      {item ? (
        <div className="p-5 sm:p-6">
          <p className="text-[1.2rem] font-semibold">Generate QR — {item.sku}</p>
          <p className="text-[0.86rem] text-ink-2">
            {item.name} · Batch {item.batch} · {fmt(item.qty)} units
          </p>
          <div className="mt-5 flex flex-col items-center gap-5 rounded-2xl border border-dashed border-line-strong bg-surface-2 p-5 sm:flex-row">
            <div className="size-36 shrink-0 rounded-xl bg-white p-2.5 shadow-card [&_svg]:size-full" dangerouslySetInnerHTML={{__html: svg}} aria-label="QR code preview" role="img" />
            <div className="text-[0.88rem] leading-relaxed">
              <p className="text-[1.05rem] font-bold">{item.sku}</p>
              <p>{item.name}</p>
              <p className="text-ink-2">
                Batch {item.batch} · EXP {item.exp}
              </p>
              <p className="text-ink-2">
                Qty {Math.min(pack, item.qty)} · {consignment}
              </p>
              <p className="mt-1 text-[0.76rem] text-ink-3">#001 of {count}</p>
            </div>
          </div>
          <p className="mt-5 mb-2 text-[0.86rem] font-semibold">Units per label</p>
          <div className="grid grid-cols-4 gap-2">
            {PACKS.map(p => (
              <button key={p} onClick={() => setPack(p)} aria-pressed={pack === p} className={cn('h-10 rounded-xl border text-[0.9rem] font-semibold', pack === p ? 'border-brand bg-brand-soft text-brand' : 'border-line')}>
                {p === 1 ? 'Each' : `${p} / pack`}
              </button>
            ))}
          </div>
          <p className="mt-3 text-[0.86rem] text-ink-2">
            <b className="text-ink">{count}</b> labels will print{Math.ceil(item.qty / pack) > MAX_LABELS ? ` (capped at ${MAX_LABELS} — choose a bigger pack)` : ''}.
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={print}>
              <Printer size={16} /> Print {count} labels
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function QrLabelPage() {
  const res = useResource(warehouseRepository.receiving.qrQueue);
  const [open, setOpen] = useState<QrLabelItem | null>(null);
  const d = res.data;
  const left = useMemo(() => d?.items.filter(i => !i.generated).length ?? 0, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  return (
    <div className="rise space-y-5">
      <Link href="/receiving?tab=variances" className="inline-flex items-center gap-1.5 text-[0.92rem] font-medium text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> Back to Variances
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="flex-1 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight">QR Label Queue</h1>
        <span className="rounded-full bg-muted px-3 py-1 text-[0.84rem] font-medium">{left ? `${left} SKU${left > 1 ? 's' : ''} to label` : 'All labelled'}</span>
      </div>
      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {d.items.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-[0.9rem]">
              <thead className="border-b border-line text-[0.84rem] font-semibold text-ink-2">
                <tr>
                  <th className="w-16 px-5 py-4 text-center">#</th>
                  <th className="px-5 py-4">SKU / Product</th>
                  <th className="px-5 py-4">Batch</th>
                  <th className="px-5 py-4 text-center">Qty to Label</th>
                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.items.map((i, k) => (
                  <tr key={i.sku}>
                    <td className="px-5 py-4 text-center text-ink-3">{k + 1}</td>
                    <td className="px-5 py-4">
                      <span className="block font-semibold">{i.sku}</span>
                      <span className="text-[0.82rem] text-ink-2">({i.name})</span>
                    </td>
                    <td className="px-5 py-4 font-mono text-[0.86rem]">{i.batch}</td>
                    <td className="px-5 py-4 text-center font-semibold">{fmt(i.qty)}</td>
                    <td className="px-5 py-4 text-center">
                      <button
                        onClick={() => setOpen(i)}
                        className={cn('inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-[0.86rem] font-semibold transition', i.generated ? 'border-green/40 text-green hover:bg-green-soft' : 'border-sky text-[#0e7490] hover:bg-sky-soft dark:text-sky')}>
                        {i.generated ? <CheckCircle2 size={16} /> : <ScanQrCode size={16} />} {i.generated ? 'Reprint' : 'Generate QR'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nothing to label" body="Confirmed receipts appear here." />
        )}
      </section>
      <section className="flex flex-col items-center rounded-2xl border border-line bg-blue-soft/40 px-4 py-10 text-center">
        <QrPrinterArt className="w-full max-w-[300px]" />
        <h2 className="mt-4 text-[1.4rem] font-semibold tracking-tight">Generate QR Labels</h2>
        <p className="mt-1 max-w-md text-ink-2">Create and print QR labels for the received items using the Consignment Number.</p>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-green/30 bg-green-soft px-4 py-2 font-semibold text-green">
          <CheckCircle2 size={17} /> Consignment No.: {d.cn}
        </span>
        <Button className="mt-5" disabled={!left} onClick={() => setOpen(d.items.find(i => !i.generated) ?? null)}>
          <QrCode size={16} /> {left ? 'Label next SKU' : 'All SKUs labelled'}
        </Button>
      </section>
      <LabelDialog
        cn={d.cn}
        item={open}
        onClose={() => setOpen(null)}
        onPrinted={async sku => {
          await warehouseRepository.receiving.markLabelled(sku);
          toast.success('Labels sent to printer', sku);
          setOpen(null);
          res.retry();
        }}
      />
    </div>
  );
}
