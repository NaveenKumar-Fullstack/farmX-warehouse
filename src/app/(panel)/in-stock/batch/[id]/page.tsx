'use client';
import {useParams} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {CheckCircle2, ChevronLeft, ChevronRight, Download, XCircle} from 'lucide-react';
import {ProductArt} from '@/components/illustrations/scenes';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, SubTabs} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadBlob, makePdf} from '@/lib/pdf';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockMovement, StockRecord} from '@/types';

type Tab = 'overview' | 'qr' | 'coa' | 'moves';
type UnitState = 'Available' | 'Reserved' | 'QC hold' | 'Damaged' | 'Quarantined';
const UNIT_TONE: Record<UnitState, string> = {Available: 'bg-green-soft text-green', Reserved: 'bg-blue-soft text-blue', 'QC hold': 'bg-amber-soft text-[#b45309] dark:text-amber', Damaged: 'bg-red-soft text-red', Quarantined: 'bg-red-soft text-red'};
const PER_PAGE = 12;

/** Every physical pack gets a serial; state follows the record's allocation. */
function unitsOf(r: StockRecord) {
  const plan: [UnitState, number][] = [
    ['Available', r.available],
    ['Reserved', r.reserved],
    ['QC hold', r.qcHold],
    ['Damaged', r.damaged],
    ['Quarantined', r.quarantined],
  ];
  const out: {serial: string; state: UnitState}[] = [];
  for (const [state, n] of plan) for (let i = 0; i < n; i++) out.push({serial: `${r.batch}-${String(out.length + 1).padStart(4, '0')}`, state});
  return out;
}

function Field({label, value}: {label: string; value: React.ReactNode}) {
  return (
    <div>
      <p className="text-[0.84rem] text-ink-3">{label}</p>
      <div className="mt-0.5 font-semibold">{value}</div>
    </div>
  );
}

export default function BatchDetailsPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => warehouseRepository.ledger.record(decodeURIComponent(id)), [id]);
  const [tab, setTab] = useState<Tab>('overview');
  const [page, setPage] = useState(1);
  const [unitState, setUnitState] = useState<'all' | UnitState>('all');
  const [qr, setQr] = useState<{serial: string; svg: string} | null>(null);
  const [move, setMove] = useState<StockMovement | null>(null);
  const d = res.data;
  const units = useMemo(() => (d ? unitsOf(d.record) : []), [d]);
  const filtered = units.filter(u => unitState === 'all' || u.state === unitState);
  useEffect(() => setPage(1), [unitState]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const r = d.record;
  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const shown = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const openQr = async (serial: string) => setQr({serial, svg: await QRCode.toString(JSON.stringify({sku: r.sku, batch: r.batch, sn: serial, cn: r.cn}), {type: 'svg', margin: 1})});
  const coaPdf = () =>
    d.coa &&
    downloadBlob(
      makePdf([
        {text: 'Certificate of Analysis', size: 18, bold: true},
        {text: `${d.coa.certificate} - ${d.coa.lab} - tested ${d.coa.tested}`, size: 9, color: [0.42, 0.45, 0.5]},
        {text: `${r.product} (${r.sku}) - Batch ${r.batch}`, bold: true},
        {rule: true},
        ...d.coa.params.map(p => ({text: `${p.name}  (spec ${p.spec})`, right: `${p.result}  ${p.pass ? 'PASS' : 'FAIL'}`, color: (p.pass ? [0.06, 0.42, 0.28] : [0.8, 0.1, 0.1]) as [number, number, number]})),
      ]),
      `${d.coa.certificate}.pdf`,
    );

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Batch Details" title="Batch Details" badge="W4.04" subtitle="Trace a batch from receipt to its storage location and quality record." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />

      <Panel>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-5">
          <ProductArt className="size-12 shrink-0" tone={r.category === 'Feed' ? '#16a34a' : '#2563eb'} />
          <h2 className="flex-1 text-[1.15rem] font-semibold">
            {r.product} · {r.batch}
          </h2>
          <OutlineBtn href={`/in-stock/product/${encodeURIComponent(r.sku)}`}>Back to product</OutlineBtn>
        </div>
        <div className="grid gap-x-10 gap-y-5 px-6 py-6 sm:grid-cols-2">
          <Field label="Consignment number" value={r.cn} />
          <Field label="Warehouse" value={r.warehouse} />
          <Field label="Manufactured" value={r.mfg} />
          <Field label="Expiry date" value={r.expiry} />
          <Field label="Bin" value={r.bin} />
          <Field label="Ownership" value={r.ownership} />
          <Field
            label="Quality status"
            value={
              <span className={cn('mt-1 inline-block rounded-md px-2.5 py-1 text-[0.8rem] font-semibold', r.quality === 'Released' ? 'bg-green-soft text-green' : r.quality === 'On hold' ? 'bg-red-soft text-red' : 'bg-amber-soft text-[#b45309] dark:text-amber')}>{r.quality}</span>
            }
          />
          <Field label="Unit of measure" value={r.uom} />
        </div>
      </Panel>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label="On-hand stock" value={r.onHand} hint="Total physical packs" color="green" />
        <StatTile label="Available" value={r.available} hint="Ready for orders" color="green" />
        <StatTile label="Reserved" value={r.reserved} hint="Customer orders" color="blue" />
        <StatTile label="QC hold" value={r.qcHold} hint="Awaiting release" color="orange" />
        <StatTile label="Damaged" value={r.damaged} hint="Not sellable" color="ink" />
        <StatTile label="Quarantined" value={r.quarantined} hint="Blocked stock" color="red" />
      </div>

      <SubTabs
        tabs={[
          {id: 'overview', label: 'Batch overview'},
          {id: 'qr', label: 'QR units'},
          {id: 'coa', label: 'COA & quality'},
          {id: 'moves', label: 'Movement history'},
        ]}
        value={tab}
        onChange={setTab}
      />

      <Panel className="rise">
        {tab === 'overview' ? (
          <div className="p-6">
            <h3 className="mb-5 text-[1.15rem] font-semibold">Stock and traceability</h3>
            <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              <Field label="SKU" value={r.sku} />
              <Field label="Product" value={r.product} />
              <Field label="Warehouse" value={r.warehouse} />
              <Field label="Batch" value={r.batch} />
              <Field label="Bin" value={r.bin} />
              <Field label="Available" value={fmt(r.available)} />
              <Field label="Reserved" value={fmt(r.reserved)} />
              <Field label="Ownership" value={r.ownership} />
            </div>
            {d.reservations.filter(x => x.state === 'Reserved').length ? (
              <p className="mt-5 rounded-xl bg-blue-soft/60 px-4 py-3 text-[0.88rem]">
                Reserved for{' '}
                {d.reservations
                  .filter(x => x.state === 'Reserved')
                  .map(x => `${x.orderId} (${x.qty})`)
                  .join(', ')}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <OutlineBtn onClick={() => setTab('qr')}>View QR units</OutlineBtn>
              <OutlineBtn onClick={() => setTab('coa')}>View COA</OutlineBtn>
              <Button href={`/in-stock/movements?batch=${encodeURIComponent(r.batch)}`}>Stock movements</Button>
            </div>
          </div>
        ) : null}

        {tab === 'qr' ? (
          <div className="p-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h3 className="flex-1 text-[1.15rem] font-semibold">QR units ({fmt(units.length)})</h3>
              <select value={unitState} onChange={e => setUnitState(e.target.value as typeof unitState)} aria-label="Unit status" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-[0.86rem]">
                <option value="all">All states</option>
                {(['Available', 'Reserved', 'QC hold', 'Damaged', 'Quarantined'] as const).map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {shown.length ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {shown.map(u => (
                  <button key={u.serial} onClick={() => openQr(u.serial)} className="flex items-center justify-between gap-2 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand">
                    <span className="font-mono text-[0.84rem] font-semibold">{u.serial}</span>
                    <span className={cn('rounded-md px-1.5 py-0.5 text-[0.7rem] font-semibold', UNIT_TONE[u.state])}>{u.state}</span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState title="No units in this state" />
            )}
            <div className="mt-4 flex items-center justify-between text-[0.84rem] text-ink-2">
              <span>
                Page {page} of {pages}
              </span>
              <span className="flex gap-2">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-8 place-items-center rounded-lg bg-surface-2 disabled:opacity-40">
                  <ChevronLeft size={15} />
                </button>
                <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-8 place-items-center rounded-lg bg-surface-2 disabled:opacity-40">
                  <ChevronRight size={15} />
                </button>
              </span>
            </div>
          </div>
        ) : null}

        {tab === 'coa' ? (
          <div className="p-6">
            <h3 className="mb-4 text-[1.15rem] font-semibold">Quality &amp; certificate</h3>
            <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
              <Field label="COA reference" value={d.coa?.certificate ?? `COA-${r.batch}`} />
              <Field label="Certificate status" value="Sample reference only" />
              <Field label="Quality review" value={r.quality === 'Released' ? 'All units released' : r.quality === 'On hold' ? 'Batch on hold' : 'Some units on hold'} />
            </div>
            <p className="mt-5 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">The live certificate must come from the approved quality system. No actual certificate is supplied in this demo.</p>
            {d.coa ? (
              <>
                <div className="mt-6 mb-4 flex flex-wrap items-center gap-3">
                  <div className="flex-1">
                    <h3 className="text-[1.15rem] font-semibold">{d.coa.certificate}</h3>
                    <p className="text-[0.86rem] text-ink-2">
                      {d.coa.lab} · tested {d.coa.tested}
                    </p>
                  </div>
                  <span className={cn('rounded-md px-2.5 py-1 text-[0.8rem] font-semibold', d.coa.params.every(p => p.pass) ? 'bg-green-soft text-green' : 'bg-red-soft text-red')}>{d.coa.params.every(p => p.pass) ? 'All parameters pass' : 'Out of specification'}</span>
                  <OutlineBtn onClick={coaPdf}>
                    <Download size={15} /> COA PDF
                  </OutlineBtn>
                </div>
                <table className="w-full text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.84rem] font-semibold">
                    <tr>
                      <th className="px-3 py-3">Parameter</th>
                      <th className="px-3 py-3">Specification</th>
                      <th className="px-3 py-3">Result</th>
                      <th className="px-3 py-3">Outcome</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.coa.params.map(p => (
                      <tr key={p.name}>
                        <td className="px-3 py-3 font-medium">{p.name}</td>
                        <td className="px-3 py-3 text-ink-2">{p.spec}</td>
                        <td className="px-3 py-3 font-semibold">{p.result}</td>
                        <td className={cn('px-3 py-3 font-semibold', p.pass ? 'text-green' : 'text-red')}>
                          <span className="inline-flex items-center gap-1">{p.pass ? <CheckCircle2 size={15} /> : <XCircle size={15} />} {p.pass ? 'Pass' : 'Fail'}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : (
              <EmptyState title="No COA on file" body="Upload the certificate from the receiving record." />
            )}
          </div>
        ) : null}

        {tab === 'moves' ? (
          <div className="pt-6">
            <h3 className="mb-4 px-6 text-[1.15rem] font-semibold">Batch movement history</h3>
            <MovementTable rows={d.movements.slice().sort((a, b) => b.at.localeCompare(a.at))} onDetails={setMove} />
          </div>
        ) : null}
      </Panel>

      <MovementDetails m={move} onClose={() => setMove(null)} />
      <Modal open={!!qr} onClose={() => setQr(null)} label="QR unit" className="max-w-xs p-5 text-center">
        {qr ? (
          <>
            <div className="mx-auto size-48 rounded-xl bg-white p-2 [&_svg]:size-full" dangerouslySetInnerHTML={{__html: qr.svg}} role="img" aria-label={`QR for ${qr.serial}`} />
            <p className="mt-3 font-mono font-semibold">{qr.serial}</p>
            <p className="text-[0.84rem] text-ink-2">
              {r.sku} · {r.cn}
            </p>
            <Button className="mt-4 w-full" onClick={() => setQr(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
