'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useRef, useState} from 'react';
import {Loader2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {RcvPicker, useSetParams} from '@/components/receiving/qc/RcvPicker';
import {ApiErrorState, EmptyState} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {fmt} from '@/lib/hooks';
import {QC_KEY, dateTime, receivingQcRepository as repo} from '@/repositories/receiving-qc.repository';
import {useCan} from '@/store/shell';

const newScanId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const n = Math.floor(Math.random() * 16);
        return (c === 'x' ? n : (n % 4) + 8).toString(16);
      });

/** Figma W6.11 "Blind Receiving & Staging": count without seeing expected PO quantities. */
function BlindReceiving({id}: {id: string}) {
  const router = useRouter();
  const setParams = useSetParams();
  const can = useCan();
  const mayCount = can(QC_KEY.receive);
  const head = useLoad(sig => repo.receiving(id, {signal: sig}), [id]);
  const res = useLoad(sig => repo.blind(id, {signal: sig}), [id]);
  const scanW = useWrite();
  const manualW = useWrite();
  const voidW = useWrite();
  const submitW = useWrite();
  const [code, setCode] = useState('');
  const [staging, setStaging] = useState('');
  const [err, setErr] = useState('');
  const [manual, setManual] = useState<{code: string; qty: string; err: string} | null>(null);
  const [lastScan, setLastScan] = useState<string | null>(null);
  const scanId = useRef<string>(newScanId());
  const input = useRef<HTMLInputElement>(null);
  const d = res.data;
  const r = head.data;

  if ((res.status === 'error' && !d) || (head.status === 'error' && !r)) return <ApiErrorState error={res.error ?? head.error} onRetry={() => (res.retry(), head.retry())} />;
  if (!d || !r) return <PageSkeleton />;
  const reload = () => (res.retry(), head.retry());
  const notBlind = r.mode !== 'BLIND';
  const locked = d.submitted || notBlind || !mayCount;
  const liveScans = d.scans.filter(s => !s.voided);
  const unresolved = d.groups.filter(g => !g.resolved).length;

  const sendScan = async (c: string, qty: number, w: typeof scanW) => {
    const out = await w.run(key => repo.blindScan(id, {scanId: scanId.current, code: c, qty, stagingCode: staging.trim() || null}, key), {reload});
    if (!out) return false;
    scanId.current = newScanId();
    setLastScan(`${c} · ${qty} unit${qty === 1 ? '' : 's'}${out.duplicate ? ' (already counted)' : out.resolved ? '' : ' · no product matched'}`);
    reload();
    return true;
  };
  const scan = async () => {
    setErr('');
    const c = code.trim();
    if (c.length < 3) return (setErr('Scan or type a product / batch code (at least 3 characters).'), input.current?.focus());
    if (await sendScan(c, 1, scanW)) {
      setCode('');
      input.current?.focus();
    }
  };
  const saveManual = async () => {
    if (!manual) return;
    const qty = Number(manual.qty);
    if (manual.code.trim().length < 3) return setManual({...manual, err: 'Enter the product / batch code.'});
    if (!manual.qty.trim() || !Number.isInteger(qty) || qty < 1 || qty > 100_000) return setManual({...manual, err: 'Enter a whole number from 1 to 100000.'});
    if (await sendScan(manual.code.trim(), qty, manualW)) setManual(null);
  };
  const submit = async () => {
    const out = await submitW.run(key => repo.blindSubmit(id, key), {success: 'Blind count submitted', reload});
    if (out) router.push(`/receiving/inspection?id=${id}`);
  };

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.11" title="Blind Receiving & Staging" subtitle="Count physical stock without displaying expected PO quantities." />

      <div className="flex flex-wrap items-start gap-3 px-1 sm:px-4">
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words text-ink-2">
            {r.rcvNo} · {notBlind ? 'Standard receiving' : d.submitted ? 'Blind count submitted' : 'Blind count active'}
          </p>
          <p className="mt-0.5 text-[0.92rem] break-words text-ink-2">
            {notBlind ? 'This receiving is not a blind count. Count it from the receiving workspace.' : d.submitted ? 'Expected quantities are now compared in quality inspection.' : 'Expected quantities remain hidden until the count is submitted.'}
          </p>
        </div>
        <button type="button" onClick={() => setParams({id: null})} className={outlineBtn}>
          Change receiving
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr] [&>*]:min-w-0">
        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Scan product or batch QR</h2>
          <p className="mt-2 text-[0.95rem] text-ink-2">Scan each physical unit or enter its code manually. GS1, vendor barcode, GTIN and SKU codes are accepted.</p>
          <label className="mt-3 block rounded-lg border border-line px-4 py-2.5 focus-within:border-brand">
            <span className="block text-[0.84rem] text-ink-2">QR input</span>
            <input
              ref={input}
              value={code}
              onChange={e => (setCode(e.target.value), setErr(''))}
              onKeyDown={e => e.key === 'Enter' && void scan()}
              disabled={locked}
              maxLength={120}
              placeholder="Scan or enter code..."
              aria-label="QR input"
              aria-invalid={!!err}
              className="w-full min-w-0 bg-transparent text-[1rem] outline-none placeholder:text-ink-3"
            />
          </label>
          <label className="mt-3 block rounded-lg border border-line px-4 py-2.5 focus-within:border-brand">
            <span className="block text-[0.84rem] text-ink-2">Staging code (optional)</span>
            <input value={staging} onChange={e => setStaging(e.target.value)} disabled={locked} maxLength={20} placeholder="e.g. STG-02" aria-label="Staging code" className="w-full min-w-0 bg-transparent text-[1rem] outline-none placeholder:text-ink-3" />
          </label>
          {err ? (
            <p role="alert" className="mt-2 text-[0.86rem] font-medium text-red">
              {err}
            </p>
          ) : null}
          {mayCount ? (
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={() => setManual({code: code.trim(), qty: '1', err: ''})} disabled={locked} className={outlineBtn}>
                Manual count
              </button>
              <button type="button" onClick={() => void scan()} disabled={locked || scanW.busy} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-semibold text-white disabled:opacity-60">
                {scanW.busy ? <Loader2 size={15} className="animate-spin" /> : null} Scan unit
              </button>
            </div>
          ) : (
            <p className="mt-3 text-[0.86rem] text-ink-3">Your role can view this count but not scan.</p>
          )}
          <p className="mt-3 truncate text-[0.92rem] text-green" title={lastScan ?? undefined}>
            Last scan: {lastScan ?? (liveScans[0] ? `${liveScans[0].code} · ${liveScans[0].qty} · ${dateTime(liveScans[0].at)}` : '—')}
          </p>
          <p className="mt-2 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight">{fmt(d.totalUnits)} units counted</p>
          {unresolved > 0 ? <p className="mt-1 text-[0.86rem] text-amber">{unresolved} code{unresolved === 1 ? '' : 's'} match no product — void those scans before submitting.</p> : null}
        </Panel>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Staging assignment</h2>
          <Badge tone={d.submitted ? 'amber' : 'orange'} className="mt-2">
            {d.submitted ? 'Awaiting QC' : r.statusLabel}
          </Badge>
          <div className="mt-3 space-y-3">
            {(
              [
                ['Dock', r.staging.dockCode ?? '—'],
                ['Vendor', r.vendor?.name ?? '—'],
                ['Purchase order', r.poNo ?? '—'],
                ['Vehicle', r.gateEntry?.vehicleRegNo ?? '—'],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-lg border border-line px-4 py-2.5">
                <p className="text-[0.84rem] text-ink-2">{k}</p>
                <p className="mt-0.5 truncate text-[1rem]" title={v}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <section className="thin-scroll overflow-x-auto rounded-xl border border-line bg-surface">
        {d.groups.length === 0 ? (
          <EmptyState title="Nothing counted yet" body="Scanned products appear here grouped by product and batch." />
        ) : (
          <table className="w-full min-w-[560px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
              <tr>
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Batch</th>
                <th className="px-3 py-3">Counted</th>
                <th className="px-3 py-3">Scans</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.groups.map(g => (
                <tr key={`${g.variantId ?? g.code}|${g.batchNo ?? ''}`}>
                  <td className="max-w-[260px] px-3 py-3">
                    <p className="truncate font-medium" title={g.name ?? g.code}>
                      {g.name ?? g.code}
                    </p>
                    <p className="truncate text-[0.78rem] text-ink-3">{g.resolved ? (g.sku ?? '—') : <span className="text-amber">No product matched</span>}</p>
                  </td>
                  <td className="px-3 py-3">{g.batchNo ?? '—'}</td>
                  <td className="px-3 py-3 font-semibold">{fmt(g.qty)}</td>
                  <td className="px-3 py-3">{g.scans}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {d.scans.length > 0 ? (
        <section className="thin-scroll overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[560px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
              <tr>
                <th className="px-3 py-3">Scan</th>
                <th className="px-3 py-3">Qty</th>
                <th className="px-3 py-3">Staging</th>
                <th className="px-3 py-3">At</th>
                <th className="px-3 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.scans.map(s => (
                <tr key={s.scanId} className={s.voided ? 'text-ink-3 line-through' : undefined}>
                  <td className="max-w-[240px] truncate px-3 py-2.5" title={s.code}>
                    {s.code}
                  </td>
                  <td className="px-3 py-2.5">{s.qty}</td>
                  <td className="px-3 py-2.5">{s.stagingCode ?? '—'}</td>
                  <td className="px-3 py-2.5">{dateTime(s.at)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {!s.voided && !locked ? (
                      <button type="button" disabled={voidW.busy} onClick={() => void voidW.run(key => repo.voidScan(id, s.scanId, key), {success: 'Scan voided', reload})} className="text-[0.84rem] font-semibold text-red hover:underline disabled:opacity-50">
                        Void
                      </button>
                    ) : s.voided ? (
                      <span className="text-[0.8rem] no-underline">Voided</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3">
        <Link href="/receiving" className={outlineBtn}>
          Back to queue
        </Link>
        {d.submitted ? (
          <Link href={`/receiving/inspection?id=${id}`} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)]">
            Open QC
          </Link>
        ) : mayCount && !notBlind ? (
          <button
            type="button"
            onClick={() => void submit()}
            disabled={submitW.busy || liveScans.length === 0}
            className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60">
            {submitW.busy ? <Loader2 size={15} className="animate-spin" /> : null}
            Submit count &amp; QC
          </button>
        ) : null}
      </div>

      <FieldModal open={!!manual} title="Manual count" sub="Enter the code and how many units carry it when labels cannot be scanned one by one." primary="Save count" onPrimary={() => void saveManual()} onClose={() => setManual(null)} busy={manualW.busy} error={manual?.err}>
        {manual ? (
          <>
            <FlowField label="Product / batch code" required>
              <input value={manual.code} onChange={e => setManual({...manual, code: e.target.value, err: ''})} maxLength={120} aria-label="Product or batch code" className={fieldCls} />
            </FlowField>
            <FlowField label="Units" required>
              <input inputMode="numeric" value={manual.qty} onChange={e => setManual({...manual, qty: e.target.value.replace(/\D/g, ''), err: ''})} aria-label="Units" className={fieldCls} />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}

function BlindPage() {
  const id = useSearchParams().get('id');
  if (id) return <BlindReceiving id={id} />;
  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.11" title="Blind Receiving & Staging" subtitle="Count physical stock without displaying expected PO quantities." />
      <RcvPicker title="Choose a blind-count receiving" hint="Receivings that are being counted. Only blind-count receivings can be scanned here." stage="IN_PROGRESS" modeFilter="BLIND" />
      <RcvPicker title="Waiting to be received" hint="Blind-count receivings queued at the dock." stage="YET_TO_RECEIVE" modeFilter="BLIND" />
    </div>
  );
}

export default function BlindReceivingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BlindPage />
    </Suspense>
  );
}
