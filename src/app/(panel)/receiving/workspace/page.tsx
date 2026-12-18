'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Archive, ArrowRight, CalendarClock, Camera, FileText, ScanQrCode, Search, Thermometer, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, BoxTabs, GridTable, PageCard, StagePills, Thumb, outlineBtn, primaryBtn, signed} from '@/components/inbound/RecvKit';
import {ReceivingPicker} from '@/components/receiving/RecvParts';
import {ApiErrorState, ComingSoon, PageSkeleton} from '@/components/ui/ApiStates';
import {AssetImage} from '@/components/ui/AssetImage';
import {cn, fmt} from '@/lib/hooks';
import {fmtDate, isEditable, receivingCore, toLineInput, type ReceivingDetail} from '@/repositories/receiving-core.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const TABS = [
  {id: 'work', label: 'Receiving Workspace', href: ''},
  {id: 'qc', label: 'QC Inspection', href: '/receiving/quality'},
  {id: 'var', label: 'Damage & Variance', href: '/receiving/variances'},
  {id: 'hist', label: 'Receiving History', href: '/receiving?tab=received'},
] as const;
const numCls = 'h-9 w-[84px] rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:opacity-60';
const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

type Action = 'batch' | 'temp' | 'evidence' | 'challan' | 'dock' | null;
type Item = {lineNo: number; sku: string; name: string; pack: string; expected: number | null; counted: number; damaged: number; batch: string | null; mfg: string | null; exp: string | null; tempC: number | null};

const itemsOf = (d: ReceivingDetail): Item[] =>
  d.lines.map(l => ({lineNo: l.lineNo, sku: l.sku ?? l.variantId.slice(0, 8), name: l.name ?? 'Unnamed product', pack: l.packLabel ?? '—', expected: l.expectedQty, counted: l.countedQty, damaged: l.damagedQty, batch: l.batchNo, mfg: l.mfgDate, exp: l.expiryDate, tempC: l.tempC}));

function Workspace({id}: {id: string}) {
  const router = useRouter();
  const can = useCan();
  const res = useLoad(signal => receivingCore.get(id, {signal}), [id]);
  const [items, setItems] = useState<Item[]>([]);
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [action, setAction] = useState<Action>(null);
  const [dirty, setDirty] = useState(false);
  const w = useWrite();
  const d = res.data;
  useEffect(() => {
    if (!d) return;
    setItems(itemsOf(d));
    setNotes(d.lines.find(l => l.remarks)?.remarks ?? '');
    setDirty(false);
  }, [d]);

  if (res.status === 'error' && !d) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const editable = isEditable(d.status) && can('inventory.receive');
  const blindPending = d.mode === 'BLIND' && d.lines.some(l => l.expectedQty === null);
  const exp = items.reduce((t, i) => t + (i.expected ?? 0), 0);
  const rec = items.reduce((t, i) => t + i.counted, 0);
  const got = items.filter(i => i.counted > 0).length;
  const pct = items.length ? Math.round((got / items.length) * 100) : 0;
  const temps = items.map(i => i.tempC).filter((x): x is number => x !== null);
  const patch = (lineNo: number, p: Partial<Item>) => {
    setItems(list => list.map(i => (i.lineNo === lineNo ? {...i, ...p} : i)));
    setDirty(true);
  };
  const set = (lineNo: number, k: 'counted' | 'damaged', v: string) => {
    const n = Math.max(0, Number(v.replace(/[^0-9]/g, '')) || 0);
    patch(lineNo, k === 'counted' ? {counted: n} : {damaged: n});
  };
  const needle = q.trim().toLowerCase();
  const shown = items.filter(i => !needle || `${i.sku} ${i.name}`.toLowerCase().includes(needle));

  const scan = (raw: string) => {
    const c = raw.trim().toUpperCase();
    if (!c) return toast.error('Enter a SKU');
    const it = items.find(i => i.sku.toUpperCase() === c) ?? items.find(i => i.sku.toUpperCase().endsWith(c));
    if (!it) return toast.error('SKU not on this receiving', `${c} is not part of ${d.rcvNo}.`);
    patch(it.lineNo, {counted: it.counted + 1});
    setCode('');
    toast.success(`${it.sku} +1`, `${fmt(it.counted + 1)}${it.expected === null ? '' : ` of ${fmt(it.expected)}`} counted`);
  };

  const save = async (then?: () => void) => {
    if (!editable) return then?.();
    if (blindPending) return toast.error('Blind count pending', 'Submit the blind scans before saving the count.');
    if (!items.some(i => i.counted > 0)) return toast.error('Nothing received yet', 'Scan or enter at least one item.');
    const bad = items.find(i => i.damaged > i.counted);
    if (bad) return toast.error('Check damaged quantity', `${bad.sku}: damaged cannot exceed received.`);
    const note = notes.trim() || null;
    const lines = items.map(i => {
      const l = d.lines.find(x => x.lineNo === i.lineNo)!;
      return toLineInput(l, {countedQty: i.counted, damagedQty: i.damaged, batchNo: i.batch, mfgDate: i.mfg, expiryDate: i.exp, tempC: i.tempC, remarks: note ?? l.remarks});
    });
    const r = await w.run(key => receivingCore.putLines(d.id, d.version, lines, key), {success: dirty ? 'Receiving saved' : undefined, reload: res.retry});
    if (r) {
      res.retry();
      then?.();
    }
  };

  const skuOptions = items.map(i => i.sku);
  const pick = (sku: string | undefined) => items.find(i => i.sku === sku);

  return (
    <div className="rise space-y-4">
      <PageCard
        crumbs={[{label: '02 Inbound Operations', href: '/inbound/dashboard'}, {label: 'Receiving & QC', href: '/receiving'}, {label: 'Receiving'}]}
        icon={<Archive size={22} />}
        title="Receiving & QC"
        subtitle="Receive shipment, verify quantities, and perform quality inspection."
        right={<StagePills labels={['ASN', 'Gate', 'Receiving', 'QC', 'GRN', 'QR', 'Put-away']} current={2} className="max-w-[560px]" />}>
        <div className="mt-5 border-t border-line pt-4">
          <BoxTabs tabs={TABS} value="work" onChange={tid => tid !== 'work' && router.push(TABS.find(t => t.id === tid)!.href)} />
        </div>
      </PageCard>

      {!isEditable(d.status) ? (
        <p className="rounded-2xl bg-amber-soft px-4 py-3 text-[0.88rem] break-words text-[#b45309] dark:text-amber">
          {d.rcvNo} is “{d.statusLabel}”; quantities are read-only here.
        </p>
      ) : blindPending ? (
        <p className="rounded-2xl bg-amber-soft px-4 py-3 text-[0.88rem] text-[#b45309] dark:text-amber">Blind count: expected quantities stay hidden until the blind scans are submitted.</p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr] [&>*]:min-w-0">
        <Box className="grid gap-5 sm:grid-cols-[180px_minmax(0,1fr)]">
          <AssetImage name="truckPhoto" sizes="180px" className="h-28 w-full -scale-x-100 rounded-xl border border-line object-cover sm:h-full sm:max-h-[130px]" />
          <div className="min-w-0">
            <h2 className="text-[1.12rem] font-semibold">Shipment Details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
              {[
                ['Receiving', d.rcvNo],
                ['Created', fmtDate(d.createdAt)],
                ['PO No.', d.poNo ?? '—'],
                ['Dock', d.staging.dockCode ?? d.dock.code ?? '—'],
                ['Vendor', d.vendor?.name ?? '—'],
                ['Challan', d.challan.no ?? '—'],
                ['Vehicle No.', d.gateEntry?.vehicleRegNo ?? '—'],
                ['Temperature', temps.length ? `${Math.min(...temps)}–${Math.max(...temps)} °C` : '—'],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[0.8rem] text-ink-2">{k}</dt>
                  <dd className={cn('truncate text-[0.95rem] font-bold', k === 'Temperature' && 'text-[#1d4ed8] dark:text-blue')} title={v}>
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Box>
        <Box>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.12rem] font-semibold">Receiving Progress</h2>
              <p className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">
                {got} of {items.length} items received
              </p>
            </div>
            <span className="text-[1.3rem] font-bold text-[#e5480f]">{pct}%</span>
          </div>
          <div className="mt-3 h-2 rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Receiving progress">
            <div className="h-full rounded-full bg-[#ef4a0c] transition-all" style={{width: `${pct}%`}} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-xl border border-[#fde3d3] bg-[#fff7f2] p-3 dark:border-line dark:bg-orange-soft/30">
              <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">Expected Qty</p>
              <p className="truncate text-[1.2rem] font-semibold">{blindPending ? '—' : fmt(exp)}</p>
            </div>
            <div className="min-w-0 rounded-xl border border-green/20 bg-[#f2fbf7] p-3 dark:bg-green-soft/30">
              <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-[#0f6b4f] dark:text-green">Received Qty</p>
              <p className="truncate text-[1.2rem] font-semibold">{fmt(rec)}</p>
            </div>
          </div>
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr] [&>*]:min-w-0">
        <Box
          title="Shipment Items"
          right={
            <label className="flex h-9 w-full max-w-[290px] min-w-0 items-center gap-2 rounded-sm border border-line bg-surface-2 px-3">
              <Search size={14} className="shrink-0 text-ink-2" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU or product name..." aria-label="Search items" className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
            </label>
          }>
          {items.length ? (
            <GridTable head={['SKU / Product', 'Pack Size', 'Expected Qty', 'Received', 'Damaged', 'Variance']} min={600}>
              {shown.map(i => {
                const v = i.expected === null ? null : i.counted - i.expected;
                return (
                  <tr key={i.lineNo}>
                    <td className="max-w-[220px] px-3 py-2.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <Thumb className="hidden size-8 2xl:grid" />
                        <span className="min-w-0">
                          <b className="block truncate" title={i.sku}>
                            {i.sku}
                          </b>
                          <span className="block truncate text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2" title={i.name}>
                            {i.name}
                            {i.batch ? ` · ${i.batch}` : ''}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="max-w-[120px] truncate px-3 py-2.5" title={i.pack}>
                      {i.pack}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{i.expected === null ? '—' : fmt(i.expected)}</td>
                    <td className="px-3 py-2.5">
                      <input type="number" min={0} value={i.counted} disabled={!editable} onChange={e => set(i.lineNo, 'counted', e.target.value)} aria-label={`Received quantity ${i.sku}`} className={numCls} />
                    </td>
                    <td className="px-3 py-2.5">
                      <input type="number" min={0} value={i.damaged} disabled={!editable} onChange={e => set(i.lineNo, 'damaged', e.target.value)} aria-label={`Damaged quantity ${i.sku}`} className={numCls} />
                    </td>
                    <td className={cn('px-3 py-2.5 font-semibold whitespace-nowrap', v === null ? 'text-ink-3' : v < 0 ? 'text-red' : v > 0 ? 'text-[#b45309]' : 'text-green')}>{v === null ? '—' : signed(v)}</td>
                  </tr>
                );
              })}
            </GridTable>
          ) : (
            <p className="rounded-xl bg-surface-2 px-4 py-6 text-center text-[0.88rem] text-ink-2">No expected lines on this receiving (no PO). Lines without a PO are added as unplanned when the count is posted from a handheld.</p>
          )}
        </Box>

        <div className="min-w-0 space-y-4">
          <Box
            title={
              <span className="flex items-center gap-2">
                <ScanQrCode size={18} className="text-[#e5480f]" /> Scan to Receive
              </span>
            }>
            <form
              onSubmit={e => {
                e.preventDefault();
                scan(code);
              }}>
              <label htmlFor="sku-code" className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">
                Scan with the handheld scanner or type the SKU (+1 per scan)
              </label>
              <div className="mt-1.5 flex min-w-0 gap-2">
                <input id="sku-code" value={code} disabled={!editable} onChange={e => setCode(e.target.value)} placeholder="Enter SKU" className="h-9 min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand" />
                <button type="submit" disabled={!editable} className={cn(outlineBtn, 'h-9 px-3')}>
                  Add
                </button>
              </div>
            </form>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-[0.78rem] text-ink-2">
              Camera / GS1 barcode reading <ComingSoon />
            </p>
          </Box>
          <Box title="Receiving Actions">
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {[
                {id: 'challan' as const, icon: <FileText size={16} />, label: d.challan.no ? `Challan · ${d.challan.no}` : 'Capture challan'},
                {id: 'dock' as const, icon: <Warehouse size={16} />, label: `Dock${d.staging.dockCode ? ` · ${d.staging.dockCode}` : ''}`},
                {id: 'batch' as const, icon: <CalendarClock size={16} />, label: 'Batch & Expiry'},
                {id: 'temp' as const, icon: <Thermometer size={16} />, label: 'Temperature'},
                {id: 'evidence' as const, icon: <Camera size={16} />, label: 'Evidence'},
              ].map(a => (
                <button key={a.id} onClick={() => setAction(a.id)} disabled={!editable && a.id !== 'evidence'} className="flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg border border-line px-3 text-[0.86rem] font-semibold transition hover:border-brand disabled:opacity-50">
                  <span className="shrink-0 text-[#e5480f]">{a.icon}</span> <span className="truncate">{a.label}</span>
                </button>
              ))}
            </div>
          </Box>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <input value={notes} disabled={!editable} onChange={e => (setNotes(e.target.value.slice(0, 500)), setDirty(true))} placeholder="Receiving Notes (Optional): packaging condition, remarks, etc." aria-label="Receiving notes" className="h-10 min-w-0 flex-[1_1_240px] rounded-sm border border-line bg-surface-2/60 px-3 text-[0.86rem] outline-none focus:border-brand" />
        {editable ? (
          <button onClick={() => save()} disabled={w.busy} className={outlineBtn}>
            {w.busy ? 'Saving…' : 'Save Receiving'}
          </button>
        ) : null}
        <button onClick={() => save(() => router.push(`/receiving/items?id=${d.id}`))} disabled={w.busy} className={primaryBtn}>
          Continue to Verification <ArrowRight size={15} />
        </button>
      </section>

      <FormModal
        open={action === 'batch'}
        onClose={() => setAction(null)}
        title="Batch & expiry"
        desc={`Record batch details for a line of ${d.rcvNo}. Saved with the count.`}
        primary="Apply"
        fields={[
          {label: 'SKU', value: skuOptions[0] ?? '', edit: skuOptions},
          {label: 'Batch number', value: items[0]?.batch ?? '', edit: true, required: true},
          {label: 'Mfg date (YYYY-MM-DD)', value: items[0]?.mfg ?? '', edit: true},
          {label: 'Expiry date (YYYY-MM-DD)', value: items[0]?.exp ?? '', edit: true},
        ]}
        onPrimary={v => {
          const it = pick(v[0]);
          if (!it) return;
          const mfg = (v[2] ?? '').trim();
          const ex = (v[3] ?? '').trim();
          const okDate = (s: string) => !s || /^\d{4}-\d{2}-\d{2}$/.test(s);
          if (!okDate(mfg) || !okDate(ex)) return toast.error('Check the dates', 'Use YYYY-MM-DD.');
          if (mfg && mfg > today) return toast.error('Mfg date in the future');
          if (mfg && ex && ex <= mfg) return toast.error('Expiry before mfg date');
          patch(it.lineNo, {batch: (v[1] ?? '').trim().toUpperCase().slice(0, 40), mfg: mfg || null, exp: ex || null});
          toast.success('Batch applied', `${it.sku} · save to keep it`);
          setAction(null);
        }}
      />
      <FormModal
        open={action === 'temp'}
        onClose={() => setAction(null)}
        title="Temperature check"
        desc="Product temperature read at the dock (−40 to 60 °C). Saved with the count."
        primary="Apply reading"
        fields={[
          {label: 'SKU', value: skuOptions[0] ?? '', edit: skuOptions},
          {label: 'Probe reading (°C)', value: '', edit: true, required: true},
        ]}
        onPrimary={v => {
          const it = pick(v[0]);
          const t = Number(v[1]);
          if (!it) return;
          if (Number.isNaN(t) || t < -40 || t > 60) return toast.error('Enter a valid reading', 'Between −40 and 60 °C.');
          patch(it.lineNo, {tempC: Math.round(t * 10) / 10});
          toast.success('Temperature applied', `${it.sku} · ${t} °C`);
          setAction(null);
        }}
      />
      <FormModal
        open={action === 'challan'}
        onClose={() => setAction(null)}
        title="Delivery challan"
        desc="Challan number and date as printed on the vendor's challan."
        primary={w.busy ? 'Saving…' : 'Save challan'}
        fields={[
          {label: 'Challan number', value: d.challan.no ?? '', edit: true, required: true},
          {label: 'Challan date (YYYY-MM-DD)', value: d.challan.date ?? today, edit: true, required: true},
        ]}
        onPrimary={async v => {
          const challanDate = (v[1] ?? '').trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(challanDate) || challanDate > today) return toast.error('Check the date', 'YYYY-MM-DD, not in the future.');
          const r = await w.run(key => receivingCore.challan(d.id, {challanNo: (v[0] ?? '').trim(), challanDate}, key), {success: 'Challan saved', reload: res.retry});
          if (r) {
            setAction(null);
            res.retry();
          }
        }}
      />
      <FormModal
        open={action === 'dock'}
        onClose={() => setAction(null)}
        title="Dock / staging"
        desc="Where this consignment is being unloaded."
        primary={w.busy ? 'Saving…' : 'Save dock'}
        fields={[{label: 'Dock code', value: d.staging.dockCode ?? '', edit: true}]}
        onPrimary={async v => {
          const r = await w.run(key => receivingCore.staging(d.id, {dockCode: (v[0] ?? '').trim().slice(0, 20) || null, stagingAreaId: d.staging.stagingAreaId}, key), {success: 'Dock saved', reload: res.retry});
          if (r) {
            setAction(null);
            res.retry();
          }
        }}
      />
      <FormModal
        open={action === 'evidence'}
        onClose={() => setAction(null)}
        title="Evidence photos"
        desc="Attaching photos to count lines is not connected yet (the count takes media ids that the upload service does not return). Describe the condition in the receiving notes instead."
        primary="OK"
        fields={[]}
        onPrimary={() => setAction(null)}
      />
    </div>
  );
}

function WorkspaceView() {
  const id = useSearchParams().get('id');
  if (!id)
    return (
      <div className="rise space-y-4">
        <PageCard crumbs={[{label: '02 Inbound Operations', href: '/inbound/dashboard'}, {label: 'Receiving & QC', href: '/receiving'}, {label: 'Receiving'}]} icon={<Archive size={22} />} title="Receiving & QC" subtitle="Pick a consignment to receive." />
        <ReceivingPicker title="Choose a receiving" body="Consignments handed over by the gate (or started manually) that still need counting." stages={['YET_TO_RECEIVE', 'IN_PROGRESS']} hrefOf={r => `/receiving/workspace?id=${r.id}`} />
      </div>
    );
  return <Workspace id={id} />;
}

export default function ReceivingWorkspacePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WorkspaceView />
    </Suspense>
  );
}
