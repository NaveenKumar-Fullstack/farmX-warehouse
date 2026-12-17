'use client';
import {useEffect, useState} from 'react';
import QRCode from 'qrcode';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {batchRepository} from '@/repositories/inventory-batch.repository';

/** One unit QR (GET stock/units/{qrCode}): identity, place, label job and print / scan history. */
export function UnitDialog({code, onClose}: {code: string | null; onClose: () => void}) {
  return (
    <Modal open={!!code} onClose={onClose} label="Unit QR" className="max-w-lg p-6">
      {code ? <UnitBody code={code} onClose={onClose} /> : null}
    </Modal>
  );
}

function UnitBody({code, onClose}: {code: string; onClose: () => void}) {
  const res = useLoad(sig => batchRepository.unit(code, {signal: sig}), [code]);
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let live = true;
    void QRCode.toString(code, {type: 'svg', margin: 1}).then(s => live && setSvg(s));
    return () => {
      live = false;
    };
  }, [code]);
  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[1.15rem] font-semibold">Unit QR</p>
          <p className="font-mono text-[0.86rem] text-ink-2">{code}</p>
        </div>
        <ModalClose onClick={onClose} />
      </div>
      <Block s={res} h="h-64" className="mt-4">
        {u => (
          <div className="mt-4 grid gap-4 sm:grid-cols-[140px_1fr]">
            <div className="size-[140px] rounded-xl border border-line bg-white p-2" dangerouslySetInnerHTML={{__html: svg}} />
            <dl className="space-y-1.5 text-[0.86rem]">
              {(
                [
                  ['Product', u.product ? `${u.product.name} (${u.product.sku})` : '—'],
                  ['Batch', u.batch ? `${u.batch.batchNo} · exp ${u.batch.expiryDate ?? '—'}` : '—'],
                  ['Status', label(u.status)],
                  ['Bin', u.bin?.code ?? '—'],
                  ['Owner', u.ownership],
                  ['Parent label', u.parentCode ?? '—'],
                  ['CN / GRN', `${u.cnNo ?? '—'} / ${u.grnNo ?? '—'}`],
                  ['Print', `${label(u.printStatus) || '—'} · ${nf(u.printCount)}×`],
                  ['Last scan', u.lastScannedAt ? timeText(u.lastScannedAt) : '—'],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line pb-1.5">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            {u.history.length ? (
              <ul className="space-y-1 text-[0.8rem] text-ink-2 sm:col-span-2">
                {u.history.slice(0, 8).map((h, i) => (
                  <li key={i}>
                    {timeText(h.at)} · {label(h.kind)} {h.detail ? `· ${h.detail}` : ''}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </Block>
    </>
  );
}
