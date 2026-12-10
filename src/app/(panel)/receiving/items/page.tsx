'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, Package, ScanQrCode, TriangleAlert} from 'lucide-react';
import {BoxTabs, Chip, GridTable, Kpi, PageCard, StagePills, ghostBtn, kg, outlineBtn, primaryBtn, recvCrumbs} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {VerifyItem} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type Tab = 'items' | 'qc' | 'disc' | 'scan';
const numCls = 'h-9 w-[88px] rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

export default function ItemVerificationPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.items);
  const [items, setItems] = useState<VerifyItem[]>([]);
  const [tab, setTab] = useState<Tab>('items');
  const d = res.data;
  useEffect(() => {
    if (d) setItems(d.items);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !items.length) return <PageSkeleton />;

  const exp = items.reduce((t, i) => t + i.expected, 0);
  const rec = items.reduce((t, i) => t + i.received, 0);
  const disc = rec - exp;
  const off = items.filter(i => i.received !== i.expected);
  const setRec = (sku: string, v: string) => setItems(p => p.map(i => (i.sku === sku ? {...i, received: Math.max(0, Number(v.replace(/[^0-9]/g, '')) || 0)} : i)));
  const rescan = (sku: string) => {
    setItems(p => p.map(i => (i.sku === sku ? {...i, scanned: true} : i)));
    toast.success(`${sku} re-scanned`, 'Pallet label confirmed');
  };
  const tabs: {id: Tab; label: string}[] = [
    {id: 'items', label: `Item Verification (${items.length})`},
    {id: 'qc', label: 'QC Inspection'},
    {id: 'disc', label: `Discrepancy (${off.length})`},
    {id: 'scan', label: 'Scan History'},
  ];

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={recvCrumbs()} title="Receiving & QC" subtitle="Verify received items, reconcile quantities and perform quality inspection." right={<StagePills labels={['ASN', 'Gate Entry', 'Receiving & QC', 'GRN', 'QR', 'Put-away']} current={2} />} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi tone="orange" icon={<Package size={18} />} label="Items" value={items.length} />
        <Kpi tone="orange" icon={<ClipboardList size={18} />} label="Expected Quantity" value={kg(exp)} />
        <Kpi tone="green" icon={<CheckCircle2 size={18} />} label="Received Quantity" value={kg(rec)} />
        <Kpi tone="red" tint={disc !== 0} icon={<TriangleAlert size={18} />} label="Discrepancy" value={<span className={cn(disc < 0 && 'text-[#b42318]')}>{disc === 0 ? '0 kg' : `${disc > 0 ? '+' : '-'}${kg(Math.abs(disc))}`}</span>} />
      </div>

      <section className="grid items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card md:grid-cols-[auto_1fr_repeat(4,minmax(0,auto))] md:gap-6">
        <AssetImage name="truckPhoto" sizes="80px" className="h-14 w-20 -scale-x-100 rounded-lg object-cover" />
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <b className="text-[1.08rem]">{d.asn}</b> <Chip tone="amber">In Receiving</Chip>
          </p>
          <p className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">
            {d.po} · {d.title}
          </p>
        </div>
        {[
          ['Vendor', d.vendor],
          ['Vehicle No.', d.vehicle],
          ['Dock', d.dock],
          ['Arrival Time', d.arrival],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 md:max-w-[170px]">
            <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
            <p className="font-bold">{v}</p>
          </div>
        ))}
      </section>

      <section className="rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <BoxTabs tabs={tabs} value={tab} onChange={t => (t === 'qc' ? router.push('/receiving/quality') : setTab(t))} className="border-b border-line pb-3" />
        <div className="mt-4">
          {tab === 'items' || tab === 'disc' ? (
            <GridTable head={['SKU / Item', 'Product', 'Expected Qty', 'Received Qty (kg)', 'Batch No.', 'Expiry Date', 'Scan Status', 'Discrepancy', 'Actions']} min={900}>
              {(tab === 'disc' ? off : items).map(i => {
                const v = i.received - i.expected;
                return (
                  <tr key={i.sku}>
                    <td className="px-3 py-2.5 font-bold whitespace-nowrap">{i.sku}</td>
                    <td className="px-3 py-2.5">
                      <span className="flex items-center gap-2.5">
                        <span aria-hidden className="size-8 shrink-0 rounded-full border border-line" /> {i.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{kg(i.expected)}</td>
                    <td className="px-3 py-2.5">
                      <input type="number" min={0} value={i.received} onChange={e => setRec(i.sku, e.target.value)} aria-label={`Received quantity ${i.sku}`} className={numCls} />
                    </td>
                    <td className="px-3 py-2.5">{i.batch}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{i.expiry}</td>
                    <td className="px-3 py-2.5">{i.scanned ? <Chip tone="green" check>Scanned</Chip> : <Chip tone="amber">Pending</Chip>}</td>
                    <td className="px-3 py-2.5">
                      {v === 0 ? (
                        '—'
                      ) : (
                        <Chip tone={v < 0 ? 'red' : 'amber'}>
                          <ArrowDown size={11} className={cn(v > 0 && 'rotate-180')} /> {v > 0 ? '+' : '-'}
                          {kg(Math.abs(v))}
                        </Chip>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <button onClick={() => rescan(i.sku)} aria-label={`Re-scan ${i.sku}`} className="grid size-8 place-items-center rounded-md border border-line hover:border-brand hover:text-brand">
                        <ScanQrCode size={15} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {tab === 'disc' && !off.length ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-ink-2">
                    No discrepancy — every item matches its ASN quantity.
                  </td>
                </tr>
              ) : null}
            </GridTable>
          ) : (
            <ol className="space-y-2">
              {d.history.map(h => (
                <li key={h.at} className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3 text-[0.88rem]">
                  <ScanQrCode size={16} className="text-[#e5480f]" />
                  <b className="flex-1">{h.what}</b>
                  <span className="text-ink-2">
                    {h.by} · {h.at}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
          <Link href="/receiving/workspace" className={ghostBtn}>
            <ArrowLeft size={14} /> Back to Receiving Queue
          </Link>
          <span className="flex-1" />
          <button onClick={() => toast.success('Draft saved', `${d.asn} · ${kg(rec)} received`)} className={outlineBtn}>
            Save as Draft
          </button>
          <button
            onClick={() => {
              if (items.some(i => !i.scanned)) return toast.error('Scan pending', 'Every item must be scanned before QC.');
              toast.success('Submitted for QC', off.length ? `${off.length} discrepancy recorded` : 'All quantities match');
              router.push('/receiving/quality');
            }}
            className={primaryBtn}>
            Submit for QC <ArrowRight size={15} />
          </button>
        </div>
      </section>
    </div>
  );
}
