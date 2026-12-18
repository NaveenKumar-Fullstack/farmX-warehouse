'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, CheckCircle2, CircleAlert, ClipboardList, Package, PencilLine, ScanQrCode, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {BoxTabs, Chip, GridTable, Kpi, PageCard, StagePills, ghostBtn, outlineBtn, primaryBtn, recvCrumbs} from '@/components/inbound/RecvKit';
import {ReceiptConfirmed, ReceivingPicker} from '@/components/receiving/RecvParts';
import {ApiErrorState, PageSkeleton, Skeleton} from '@/components/ui/ApiStates';
import {AssetImage} from '@/components/ui/AssetImage';
import {cn, fmt} from '@/lib/hooks';
import {BLOCKER_LABEL, fmtDateTime, isEditable, receivingCore, toLineInput, type ConfirmResult} from '@/repositories/receiving-core.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

type Tab = 'items' | 'qc' | 'disc' | 'scan';
const numCls = 'h-9 w-[88px] rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-60';

function History({id}: {id: string}) {
  const res = useLoad(signal => receivingCore.timeline(id, {signal}), [id]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <Skeleton className="h-40" />;
  if (!res.data.items.length) return <p className="px-2 py-8 text-center text-ink-2">No activity recorded yet.</p>;
  return (
    <ol className="space-y-2">
      {res.data.items.map(h => (
        <li key={h.id} className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.88rem]">
          <ScanQrCode size={16} className="shrink-0 text-[#e5480f]" />
          <b className="min-w-0 flex-[1_1_200px] break-words">{h.label}</b>
          <span className="min-w-0 break-words text-ink-2">
            {h.by?.name ?? (h.by ? 'Staff' : 'System')} · {fmtDateTime(h.at)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Verify({id}: {id: string}) {
  const router = useRouter();
  const can = useCan();
  const res = useLoad(signal => receivingCore.get(id, {signal}), [id]);
  const summary = useLoad(signal => (res.data && (res.data.status === 'REVIEW' || isEditable(res.data.status)) ? receivingCore.summary(id, {signal}) : Promise.resolve(null)), [id, res.data?.version]);
  const [counted, setCounted] = useState<Record<number, number>>({});
  const [tab, setTab] = useState<Tab>('items');
  const [done, setDone] = useState<ConfirmResult | null>(null);
  const w = useWrite();
  const d = res.data;
  useEffect(() => {
    if (d) setCounted(Object.fromEntries(d.lines.map(l => [l.lineNo, l.countedQty])));
  }, [d]);

  if (res.status === 'error' && !d) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const editable = isEditable(d.status) && can('inventory.receive');
  const qty = (lineNo: number, fallback: number) => counted[lineNo] ?? fallback;
  const dirty = d.lines.some(l => qty(l.lineNo, l.countedQty) !== l.countedQty);
  const exp = d.lines.reduce((t, l) => t + (l.expectedQty ?? 0), 0);
  const rec = d.lines.reduce((t, l) => t + qty(l.lineNo, l.countedQty), 0);
  const blind = d.lines.some(l => l.expectedQty === null);
  const disc = blind ? null : rec - exp;
  const off = d.lines.filter(l => l.expectedQty !== null && qty(l.lineNo, l.countedQty) !== l.expectedQty);
  const blockers = summary.data?.blockers ?? [];
  const tabs: {id: Tab; label: string}[] = [
    {id: 'items', label: `Item Verification (${d.lines.length})`},
    {id: 'qc', label: 'QC Inspection'},
    {id: 'disc', label: `Discrepancy (${off.length})`},
    {id: 'scan', label: 'Activity'},
  ];

  const saveLines = async () => {
    const lines = d.lines.map(l => toLineInput(l, {countedQty: qty(l.lineNo, l.countedQty), damagedQty: Math.min(l.damagedQty, qty(l.lineNo, l.countedQty))}));
    return w.run(key => receivingCore.putLines(d.id, d.version, lines, key), {reload: res.retry});
  };
  const saveDraft = async () => {
    if (!dirty && d.status === 'REVIEW') return toast.info('Nothing changed');
    const r = await saveLines();
    if (r) {
      toast.success('Draft saved', `${r.rcvNo} · ${fmt(r.lines.reduce((t, l) => t + l.countedQty, 0))} received`);
      res.retry();
    }
  };
  const submit = async () => {
    if (dirty || d.status !== 'REVIEW') {
      const r = await saveLines();
      if (!r) return;
      res.retry();
      const s = await receivingCore.summary(d.id).catch(() => null);
      if (s?.blockers.length) return toast.error('Not ready to confirm', s.blockers.map(b => BLOCKER_LABEL[b] ?? b).join(' · '));
    } else if (blockers.length) return toast.error('Not ready to confirm', blockers.map(b => BLOCKER_LABEL[b] ?? b).join(' · '));
    const c = await w.run(key => receivingCore.confirm(d.id, key), {reload: res.retry});
    if (c) {
      setDone(c);
      res.retry();
    }
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={recvCrumbs()} title="Receiving & QC" subtitle="Verify received items, reconcile quantities and confirm the consignment for inspection." right={<StagePills labels={['ASN', 'Gate Entry', 'Receiving & QC', 'GRN', 'QR', 'Put-away']} current={2} />} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi tone="orange" icon={<Package size={18} />} label="Items" value={d.lines.length} />
        <Kpi tone="orange" icon={<ClipboardList size={18} />} label="Expected Quantity" value={blind ? '—' : fmt(exp)} />
        <Kpi tone="green" icon={<CheckCircle2 size={18} />} label="Received Quantity" value={fmt(rec)} />
        <Kpi tone="red" tint={!!disc} icon={<TriangleAlert size={18} />} label="Discrepancy" value={<span className={cn(disc !== null && disc < 0 && 'text-[#b42318]')}>{disc === null ? '—' : disc === 0 ? '0' : `${disc > 0 ? '+' : '−'}${fmt(Math.abs(disc))}`}</span>} />
      </div>

      <section className="grid min-w-0 items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card md:grid-cols-[auto_minmax(0,1fr)_repeat(4,minmax(0,auto))] md:gap-6">
        <AssetImage name="truckPhoto" sizes="80px" className="h-14 w-20 -scale-x-100 rounded-lg object-cover" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <b className="text-[1.08rem] break-all">{d.rcvNo}</b> <Chip tone={isEditable(d.status) ? 'amber' : 'green'}>{d.statusLabel}</Chip>
          </p>
          <p className="truncate text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2" title={`${d.poNo ?? 'No PO'} · challan ${d.challan.no ?? '—'}`}>
            {d.poNo ?? 'No PO'} · challan {d.challan.no ?? '—'}
          </p>
        </div>
        {[
          ['Vendor', d.vendor?.name ?? '—'],
          ['Vehicle No.', d.gateEntry?.vehicleRegNo ?? '—'],
          ['Dock', d.staging.dockCode ?? d.dock.code ?? '—'],
          ['Created', fmtDateTime(d.createdAt)],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 md:max-w-[170px]">
            <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
            <p className="truncate font-bold" title={v}>
              {v}
            </p>
          </div>
        ))}
      </section>

      {blockers.length && isEditable(d.status) ? (
        <ul className="space-y-1 rounded-2xl bg-amber-soft px-4 py-3 text-[0.86rem] text-[#b45309] dark:text-amber">
          {blockers.map(b => (
            <li key={b} className="flex items-center gap-2">
              <CircleAlert size={15} className="shrink-0" /> {BLOCKER_LABEL[b] ?? b}
            </li>
          ))}
        </ul>
      ) : null}

      <section className="min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <BoxTabs tabs={tabs} value={tab} onChange={t => (t === 'qc' ? router.push(`/receiving/inspection?id=${d.id}`) : setTab(t))} className="border-b border-line pb-3" />
        <div className="mt-4">
          {tab === 'items' || tab === 'disc' ? (
            <GridTable head={['SKU / Item', 'Product', 'Expected Qty', 'Received Qty', 'Batch No.', 'Expiry Date', 'Scan Status', 'Discrepancy', 'Actions']} min={900}>
              {(tab === 'disc' ? off : d.lines).map(l => {
                const n = qty(l.lineNo, l.countedQty);
                const v = l.expectedQty === null ? null : n - l.expectedQty;
                return (
                  <tr key={l.lineNo}>
                    <td className="max-w-[140px] px-3 py-2.5 font-bold">
                      <span className="block truncate" title={l.sku ?? undefined}>
                        {l.sku ?? '—'}
                      </span>
                    </td>
                    <td className="max-w-[220px] px-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span aria-hidden className="size-8 shrink-0 rounded-full border border-line" />
                        <span className="min-w-0 truncate" title={l.name ?? undefined}>
                          {l.name ?? '—'}
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{l.expectedQty === null ? '—' : fmt(l.expectedQty)}</td>
                    <td className="px-3 py-2.5">
                      <input type="number" min={0} value={n} disabled={!editable} onChange={e => setCounted(p => ({...p, [l.lineNo]: Math.max(0, Number(e.target.value.replace(/[^0-9]/g, '')) || 0)}))} aria-label={`Received quantity ${l.sku ?? l.lineNo}`} className={numCls} />
                    </td>
                    <td className="px-3 py-2.5">{l.batchNo ?? <span className="text-red">Missing</span>}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{l.expiryDate ?? '—'}</td>
                    <td className="px-3 py-2.5">
                      {l.scanStatus === 'SCANNED' ? (
                        <Chip tone="green" check>
                          Counted
                        </Chip>
                      ) : (
                        <Chip tone="amber">Pending</Chip>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {v === null || v === 0 ? (
                        '—'
                      ) : (
                        <Chip tone={v < 0 ? 'red' : 'amber'}>
                          <ArrowDown size={11} className={cn(v > 0 && 'rotate-180')} /> {v > 0 ? '+' : '−'}
                          {fmt(Math.abs(v))}
                        </Chip>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <Link href={`/receiving/workspace?id=${d.id}`} aria-label={`Edit ${l.sku ?? l.lineNo} in the workspace`} className="grid size-8 place-items-center rounded-md border border-line hover:border-brand hover:text-brand">
                        <PencilLine size={15} />
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {(tab === 'disc' && !off.length) || !d.lines.length ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-ink-2">
                    {d.lines.length ? 'No discrepancy — every item matches its expected quantity.' : 'No lines on this receiving yet.'}
                  </td>
                </tr>
              ) : null}
            </GridTable>
          ) : (
            <History id={d.id} />
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
          <Link href={`/receiving/workspace?id=${d.id}`} className={ghostBtn}>
            <ArrowLeft size={14} /> Back to Workspace
          </Link>
          <span className="flex-1" />
          {editable ? (
            <>
              <button onClick={saveDraft} disabled={w.busy} className={outlineBtn}>
                Save as Draft
              </button>
              <button onClick={submit} disabled={w.busy} className={primaryBtn}>
                {w.busy ? 'Working…' : 'Confirm & send to QC'} <ArrowRight size={15} />
              </button>
            </>
          ) : d.status === 'RECEIVED' ? (
            <Link href={`/receiving/inspection?id=${d.id}`} className={primaryBtn}>
              Go to inspection <ArrowRight size={15} />
            </Link>
          ) : (
            <Link href={`/receiving/${d.id}`} className={primaryBtn}>
              Open receipt <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </section>
      <ReceiptConfirmed result={done} vendor={d.vendor?.name} onClose={() => setDone(null)} onView={() => router.push(`/receiving/${d.id}`)} onLabels={() => router.push(`/receiving/inspection?id=${d.id}`)} />
    </div>
  );
}

function ItemsView() {
  const id = useSearchParams().get('id');
  if (!id)
    return (
      <div className="rise space-y-4">
        <PageCard crumbs={recvCrumbs()} title="Receiving & QC" subtitle="Pick a consignment to verify." />
        <ReceivingPicker title="Choose a receiving to verify" body="Consignments being counted. Confirming creates the consignment note (CN) and sends them to QC." stages={['IN_PROGRESS', 'YET_TO_RECEIVE']} hrefOf={r => `/receiving/items?id=${r.id}`} />
      </div>
    );
  return <Verify id={id} />;
}

export default function ItemVerificationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ItemsView />
    </Suspense>
  );
}
