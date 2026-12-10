'use client';
import {useState} from 'react';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {TRANSFER_FLOW, TrScanner, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {MOCK_TRF_STOCK, TRF_VARIANCE_REASONS} from '@/mocks/transfer.mock';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

export default function TransferVariancesPage() {
  const res = useTransferFlow();
  const [open, setOpen] = useState(false);
  const [sku, setSku] = useState(MOCK_TRF_STOCK[0]!.sku);
  const [tr, setTr] = useState('');
  const [counted, setCounted] = useState('');
  const [reason, setReason] = useState<string>(TRF_VARIANCE_REASONS[0]);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const candidates = d.overview.filter(t => t.status !== 'Rejected');
  const trFor = (s: string) => candidates.find(t => t.sku === s || t.lines?.some(l => l.sku === s));
  const curTr = candidates.find(t => t.id === tr) ?? trFor(sku) ?? candidates[0];
  const expected = curTr ? (curTr.lines?.find(l => l.sku === sku)?.qty ?? (curTr.sku === sku ? curTr.qty : 0)) : 0;
  const line = MOCK_TRF_STOCK.find(s => s.sku === sku)!;

  const openFor = (s: string) => {
    setSku(s);
    setTr(trFor(s)?.id ?? candidates[0]?.id ?? '');
    setCounted('');
    setReason(TRF_VARIANCE_REASONS[0]);
    setOpen(true);
  };
  const scan = (code: string) => {
    const c = code.trim().toUpperCase();
    const l = MOCK_TRF_STOCK.find(s => [s.sku, s.batch, s.asn, s.loc].some(x => x.toUpperCase() === c));
    if (!l) {
      toast.error('Scan not matched', c ? `“${code.trim()}” does not match any product, ASN or location.` : 'Scan or type a QR / barcode.');
      return false;
    }
    toast.success(`${l.name} scanned`, `${l.sku} · ${l.batch} — record the counted quantity`);
    openFor(l.sku);
    return true;
  };
  const record = async () => {
    if (!curTr) return;
    setBusy(true);
    try {
      const v = await transferRepository.recordVariance({tr: curTr.id, sku, expected, counted: counted === '' ? -1 : Number(counted), reason});
      toast.success('Variance recorded', `${v.id} · ${v.tr} · ${v.counted - v.expected > 0 ? '+' : ''}${v.counted - v.expected} ${line.unit}`);
      setOpen(false);
      res.retry();
    } catch (e) {
      toast.error('Could not record variance', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };
  const diff = counted === '' ? null : Number(counted) - expected;

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="variances" section="Transfer Variances" sectionSub="Short, damaged or unscanned receipts need evidence and authorized reconciliation." sectionSmall>
      <GFCard title="Variance reporting">
        <div className="space-y-4">
          <TrScanner onScan={scan} />
          <button type="button" onClick={() => openFor(sku)} className={cn(orangeBtn, 'h-9 rounded-lg px-5 text-[0.8rem]')}>
            Stock count exception
          </button>
        </div>
      </GFCard>
      <GFModal
        open={open}
        title="Stock Count Exception"
        onClose={() => setOpen(false)}
        onConfirm={record}
        busy={busy}
        confirmLabel="Record variance"
        note="Variances need evidence and Super Admin reconciliation before stock is adjusted."
        rows={[
          ['Product', `${line.name} · ${line.sku}`],
          ['Batch', `${line.batch} · ${line.expiry}`],
          ['Expected qty', `${expected.toLocaleString('en-IN')} ${line.unit}`],
          ['Variance', diff === null ? '—' : `${diff > 0 ? '+' : ''}${diff} ${line.unit}`],
        ]}>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-[0.78rem] font-semibold">
            Transfer
            <MiniSelect label="Transfer" value={curTr?.id ?? ''} options={candidates.map(t => t.id)} onChange={setTr} className="mt-1.5 w-full" />
          </label>
          <label className="block text-[0.78rem] font-semibold">
            Product
            <MiniSelect label="Product" value={sku} options={MOCK_TRF_STOCK.map(s => s.sku)} onChange={setSku} className="mt-1.5 w-full" />
          </label>
          <label className="block text-[0.78rem] font-semibold">
            Counted qty
            <input value={counted} onChange={e => setCounted(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="e.g. 495" className="mt-1.5 h-11 w-full rounded-xl border border-line bg-surface px-3 text-[0.88rem] font-normal shadow-card outline-none focus:border-brand" />
          </label>
          <label className="block text-[0.78rem] font-semibold">
            Reason
            <MiniSelect label="Reason" value={reason} options={TRF_VARIANCE_REASONS} onChange={setReason} className="mt-1.5 w-full" />
          </label>
        </div>
      </GFModal>
    </GFPage>
  );
}
