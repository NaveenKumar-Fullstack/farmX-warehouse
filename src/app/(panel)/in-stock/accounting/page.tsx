'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Ban, Box, CircleCheck, Eye, FlaskConical, Plus, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, money, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {ColorDonut} from '@/components/charts';
import {InvBtn, InvCard, InvHeader, InvKpi, InvTabs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {InvoiceCaptureModal} from '@/components/stock/InvoiceCapture';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {accountingRepository as A, INVOICE_STATUSES, paise, type InvoiceStatus, type Unposted} from '@/repositories/accounting.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const INVOICE_TONE: Record<InvoiceStatus, StatusTone> = {PENDING: 'amber', VERIFIED: 'blue', POSTED: 'green', REJECTED: 'red'};
const DONUT: Record<InvoiceStatus, string> = {PENDING: '#f59e0b', VERIFIED: '#3b82f6', POSTED: '#16a34a', REJECTED: '#dc2626'};

/** Accounting Stock (D5): kpis, unposted receipts, the supplier-invoice ledger (N44) with status donut, capture (N46). */
export default function AccountingStockPage() {
  const router = useRouter();
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [capture, setCapture] = useState(false);
  const [unposted, setUnposted] = useState<Unposted[]>([]);
  const [cursor, setCursor] = useState<string | undefined>();
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [status, query, warehouseId]);
  const kpis = useLoad(sig => A.kpis(warehouseId, {signal: sig}), [warehouseId]);
  const ledger = useLoad(sig => A.documents({warehouseId, status: status || undefined, q: query || undefined}, page, limit, {signal: sig}), [warehouseId, status, query, page, limit]);
  const unp = useLoad(sig => A.unposted(warehouseId, cursor, {signal: sig}), [warehouseId, cursor]);
  useEffect(() => setUnposted([]), [warehouseId]);
  useEffect(() => {
    if (unp.data) setUnposted(s => (cursor ? [...s, ...unp.data!.items.filter(x => !s.some(y => y.receiptId === x.receiptId))] : unp.data!.items));
  }, [unp.data, cursor]);
  const k = kpis.data;
  const sum = ledger.data?.meta.summary;
  const byStatus = sum?.byStatus ?? {};
  const totalDocs = INVOICE_STATUSES.reduce((t, s) => t + (byStatus[s] ?? 0), 0);
  const nextCursor = unp.data?.meta.nextCursor;

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Accounting Stock'}]}
        title="Accounting Stock"
        subtitle="Accounting-side stock, unposted receipts and supplier invoices waiting to be verified and posted."
        actions={
          can('inventory.receive') ? (
            <InvBtn variant="orange" onClick={() => setCapture(true)} disabled={!warehouseId}>
              <Plus size={16} /> Capture invoice
            </InvBtn>
          ) : null
        }
      />
      <InvTabs />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Accounting Stock Value" value={kpis.status === 'loading' ? '…' : money(k?.stockValue?.amount ?? null)} icon={<Box size={20} />} tone="orange" hint={k?.stockValue?.basis ? `at ${label(String(k.stockValue.basis))} price` : undefined} />
        <InvKpi label="Total Stock (Acct.)" value={kpis.status === 'loading' ? '…' : nf(k?.accounting)} unit="Units" icon={<CircleCheck size={20} />} tone="green" hint={k ? `Physical ${nf(k.physical)} · traceability ${pctText(k.traceabilityPct)}` : undefined} />
        <InvKpi label="Pending GRN" value={kpis.status === 'loading' ? '…' : nf(k?.unposted.pendingGrn)} unit="Units" icon={<FlaskConical size={20} />} tone="amber" hint={k ? `${nf(k.unposted.rejected)} rejected units unposted` : undefined} />
        <InvKpi label="Pending Invoice" value={sum ? nf(sum.pendingInvoice) : '—'} icon={<Ban size={20} />} tone="red" hint="Posted GRNs without a supplier invoice" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <InvCard title="Stock Value Trend">
          <ComingSoon />
        </InvCard>
        <InvCard title="Reconciliation Health" note="(invoice status)">
          <div className="flex items-center gap-5">
            <ColorDonut parts={INVOICE_STATUSES.map(s => ({label: label(s), value: byStatus[s] ?? 0, color: DONUT[s]}))} center={nf(totalDocs)} sub="Documents" size={150} />
            <ul className="space-y-2 text-[0.86rem]">
              {INVOICE_STATUSES.map(s => (
                <li key={s}>
                  <button type="button" onClick={() => setStatus(st => (st === s ? '' : s))} className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{background: DONUT[s]}} /> {label(s)} <b>{nf(byStatus[s] ?? 0)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </InvCard>
      </div>

      <InvCard title="Unposted receipts" note="(received, GRN not posted yet)">
        <InvTable minW={760} head={['CN', 'Vendor', 'Received', 'Age', 'Pending GRN qty', 'Rejected unposted', '']}>
          {unposted.map(u => (
            <tr key={u.receiptId}>
              <Td className="font-mono font-semibold">{u.cnNo}</Td>
              <Td>{u.vendor?.name ?? '—'}</Td>
              <Td className="text-[0.84rem]">{timeText(u.receivedAt)}</Td>
              <Td>{nf(u.ageHours)} h</Td>
              <Td>{nf(u.pendingGrnQty)}</Td>
              <Td>{nf(u.rejectedUnpostedQty)}</Td>
              <Td>
                {u.receivingId ? (
                  <Link href={`/receiving/${u.receivingId}`} className="text-[0.84rem] font-semibold text-brand hover:underline">
                    Open
                  </Link>
                ) : null}
              </Td>
            </tr>
          ))}
          {!unposted.length ? (
            <tr>
              <Td className="py-6 text-center text-ink-3">{unp.status === 'loading' ? 'Loading…' : unp.status === 'error' ? 'Could not load unposted receipts.' : 'Every receipt is posted.'}</Td>
            </tr>
          ) : null}
        </InvTable>
        {nextCursor ? (
          <div className="mt-3 flex justify-center">
            <InvBtn onClick={() => setCursor(nextCursor)} disabled={unp.status === 'loading'}>
              Load more
            </InvBtn>
          </div>
        ) : null}
      </InvCard>

      <InvCard title="Document ledger" note="(supplier invoices)">
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-line px-3">
            <Search size={15} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Invoice, GRN, receiving or vendor" aria-label="Search documents" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <select value={status} onChange={e => setStatus(e.target.value as InvoiceStatus | '')} aria-label="Status" className="h-10 rounded-lg border border-line bg-surface px-2.5 text-[0.86rem]">
            <option value="">All statuses</option>
            {INVOICE_STATUSES.map(s => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </div>
        <Block s={ledger} h="h-60">
          {d => (
            <>
              <InvTable minW={1000} head={['Document', 'Invoice', 'Vendor', 'GRN', 'Invoice date', 'Total', 'Match', 'Status', '']}>
                {d.items.map(r => (
                  <tr key={r.id} className="cursor-pointer hover:bg-surface-2" onClick={() => router.push(`/in-stock/accounting/${r.id}`)}>
                    <Td className="font-mono text-[0.84rem] font-semibold">{r.docNo}</Td>
                    <Td>{r.invoiceNo}</Td>
                    <Td>{r.vendorName ?? '—'}</Td>
                    <Td className="font-mono text-[0.82rem]">{r.grnNos.join(', ') || r.rcvNo}</Td>
                    <Td>{r.invoiceDate}</Td>
                    <Td className="font-semibold">{paise(r.totalPaise)}</Td>
                    <Td>{r.hasDiscrepancy ? <Pill tone="red">Discrepancy</Pill> : <Pill tone="green">Matched</Pill>}</Td>
                    <Td>
                      <Pill tone={INVOICE_TONE[r.status]}>{label(r.status)}</Pill>
                    </Td>
                    <Td>
                      <Link href={`/in-stock/accounting/${r.id}`} aria-label={`Open ${r.docNo}`} onClick={e => e.stopPropagation()} className="text-ink-2 hover:text-brand">
                        <Eye size={16} />
                      </Link>
                    </Td>
                  </tr>
                ))}
                {!d.items.length ? (
                  <tr>
                    <Td className="py-10 text-center text-ink-3">No supplier invoices.</Td>
                  </tr>
                ) : null}
              </InvTable>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={l => setLimit(Math.min(l, 50))} rowsShown={d.items.length} />
            </>
          )}
        </Block>
      </InvCard>
      {capture ? <InvoiceCaptureModal onClose={() => setCapture(false)} onDone={inv => (setCapture(false), router.push(`/in-stock/accounting/${inv.id}`))} /> : null}
    </div>
  );
}
