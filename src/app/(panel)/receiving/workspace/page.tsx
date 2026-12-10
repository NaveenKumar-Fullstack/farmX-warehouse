'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Archive, ArrowRight, CalendarClock, Camera, ScanQrCode, Search, Thermometer} from 'lucide-react';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, BoxTabs, GridTable, PageCard, StagePills, Thumb, kg, outlineBtn, primaryBtn, signed} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {WorkItem} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

const TABS = [
  {id: 'work', label: 'Receiving Workspace', href: ''},
  {id: 'qc', label: 'QC Inspection', href: '/receiving/quality'},
  {id: 'var', label: 'Damage & Variance', href: '/receiving/variances'},
  {id: 'hist', label: 'Receiving History', href: '/receiving?tab=received'},
] as const;
const numCls = 'h-9 w-[84px] rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';

type Action = 'batch' | 'temp' | 'evidence' | null;

export default function ReceivingWorkspacePage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.workspace);
  const [items, setItems] = useState<WorkItem[]>([]);
  const [q, setQ] = useState('');
  const [code, setCode] = useState('');
  const [notes, setNotes] = useState('');
  const [action, setAction] = useState<Action>(null);
  const [evidence, setEvidence] = useState(0);
  const d = res.data;
  useEffect(() => {
    if (d) setItems(d.items);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !items.length) return <PageSkeleton />;

  const exp = items.reduce((t, i) => t + i.expected, 0);
  const rec = items.reduce((t, i) => t + i.received, 0);
  const got = items.filter(i => i.received > 0).length;
  const pct = Math.round((got / items.length) * 100);
  const set = (sku: string, k: 'received' | 'damaged', v: string) => setItems(p => p.map(i => (i.sku === sku ? {...i, [k]: Math.max(0, Number(v.replace(/[^0-9]/g, '')) || 0)} : i)));
  const shown = items.filter(i => !q.trim() || `${i.sku} ${i.name}`.toLowerCase().includes(q.trim().toLowerCase()));

  const scan = (raw: string) => {
    const c = raw.trim().toUpperCase();
    if (!c) return toast.error('Enter a SKU or barcode');
    const it = items.find(i => i.sku === c || i.sku.endsWith(c));
    if (!it) return toast.error('SKU not on this ASN', `${c} is not part of ${d.asn}.`);
    const crate = Number(it.pack.match(/\d+/)?.[0] ?? 1);
    const next = Math.min(it.expected, it.received + crate);
    setItems(p => p.map(i => (i.sku === it.sku ? {...i, received: next} : i)));
    setCode('');
    toast.success(`${it.sku} scanned`, `+${crate} kg · ${kg(next)} of ${kg(it.expected)}`);
  };

  return (
    <div className="rise space-y-4">
      <PageCard
        crumbs={[{label: '02 Inbound Operations', href: '/inbound/dashboard'}, {label: 'Receiving & QC', href: '/receiving'}, {label: 'Receiving'}]}
        icon={<Archive size={22} />}
        title="Receiving & QC"
        subtitle="Receive shipment, verify quantities, and perform quality inspection."
        right={<StagePills labels={['ASN', 'Gate', 'Receiving', 'QC', 'GRN', 'QR', 'Put-away']} current={2} className="max-w-[560px]" />}>
        <div className="mt-5 border-t border-line pt-4">
          <BoxTabs tabs={TABS} value="work" onChange={id => id !== 'work' && router.push(TABS.find(t => t.id === id)!.href)} />
        </div>
      </PageCard>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <AssetImage name="truckPhoto" sizes="180px" className="h-28 w-full -scale-x-100 rounded-xl border border-line object-cover sm:h-full sm:max-h-[130px]" />
          <div className="min-w-0">
            <h2 className="text-[1.12rem] font-semibold">Shipment Details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
              {[
                ['ASN No.', d.asn],
                ['Shipment Date', d.date],
                ['PO No.', d.po],
                ['Dock', d.dock],
                ['Vendor', d.vendor],
                ['Product Type', d.type],
                ['Vehicle No.', d.vehicle],
                ['Temperature', d.temp],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[0.8rem] text-ink-2">{k}</dt>
                  <dd className={cn('text-[0.95rem] font-bold', k === 'Temperature' && 'text-[#1d4ed8] dark:text-blue')}>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Box>
        <Box>
          <div className="flex items-start gap-3">
            <div className="flex-1">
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
            <div className="rounded-xl border border-[#fde3d3] bg-[#fff7f2] p-3 dark:border-line dark:bg-orange-soft/30">
              <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">Expected Qty</p>
              <p className="text-[1.2rem] font-semibold">{kg(exp)}</p>
            </div>
            <div className="rounded-xl border border-green/20 bg-[#f2fbf7] p-3 dark:bg-green-soft/30">
              <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-[#0f6b4f] dark:text-green">Received Qty</p>
              <p className="text-[1.2rem] font-semibold">{kg(rec)}</p>
            </div>
          </div>
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box
          title="Shipment Items"
          right={
            <label className="flex h-9 w-full max-w-[290px] items-center gap-2 rounded-sm border border-line bg-surface-2 px-3">
              <Search size={14} className="text-ink-2" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU or product name..." aria-label="Search items" className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
            </label>
          }>
          <GridTable head={['SKU / Product', 'Pack Size', 'Expected Qty', 'Received (kg)', 'Damaged (kg)', 'Variance']} min={600}>
            {shown.map(i => {
              const v = i.received - i.expected;
              return (
                <tr key={i.sku}>
                  <td className="px-3 py-2.5">
                    <span className="flex items-center gap-3">
                      <Thumb className="hidden size-8 2xl:grid" />
                      <span>
                        <b className="block whitespace-nowrap">{i.sku}</b>
                        <span className="text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2">{i.name}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{i.pack}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{kg(i.expected)}</td>
                  <td className="px-3 py-2.5">
                    <input type="number" min={0} value={i.received} onChange={e => set(i.sku, 'received', e.target.value)} aria-label={`Received quantity ${i.sku}`} className={numCls} />
                  </td>
                  <td className="px-3 py-2.5">
                    <input type="number" min={0} value={i.damaged} onChange={e => set(i.sku, 'damaged', e.target.value)} aria-label={`Damaged quantity ${i.sku}`} className={numCls} />
                  </td>
                  <td className={cn('px-3 py-2.5 font-semibold whitespace-nowrap', v < 0 ? 'text-red' : v > 0 ? 'text-[#b45309]' : 'text-green')}>{signed(v, ' kg')}</td>
                </tr>
              );
            })}
          </GridTable>
        </Box>

        <div className="space-y-4">
          <Box title={<span className="flex items-center gap-2"><ScanQrCode size={18} className="text-[#e5480f]" /> Scan to Receive</span>}>
            <button onClick={() => scan(items.find(i => i.received < i.expected)?.sku ?? items[0].sku)} className="flex w-full flex-col items-center rounded-xl border border-line bg-surface-2/60 px-4 py-5 text-center transition hover:border-brand">
              <ScanQrCode size={30} className="text-[#e5480f]" />
              <b className="mt-2">Scan SKU / Pallet QR</b>
              <span className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">Use a barcode scanner or camera</span>
            </button>
            <form
              className="mt-4"
              onSubmit={e => {
                e.preventDefault();
                scan(code);
              }}>
              <label htmlFor="sku-code" className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">
                Or enter manually
              </label>
              <input id="sku-code" value={code} onChange={e => setCode(e.target.value)} placeholder="Enter SKU / Barcode" className="mt-1.5 h-9 w-full rounded-sm border border-line bg-surface px-3 text-[0.86rem] outline-none focus:border-brand" />
            </form>
          </Box>
          <Box title="Receiving Actions">
            <div className="space-y-2">
              {[
                {id: 'batch' as const, icon: <CalendarClock size={16} />, label: 'Batch & Expiry'},
                {id: 'temp' as const, icon: <Thermometer size={16} />, label: 'Temperature'},
                {id: 'evidence' as const, icon: <Camera size={16} />, label: `Evidence${evidence ? ` (${evidence})` : ''}`},
              ].map(a => (
                <button key={a.id} onClick={() => setAction(a.id)} className="flex h-9 w-full items-center gap-2.5 rounded-lg border border-line px-3 text-[0.86rem] font-semibold transition hover:border-brand">
                  <span className="text-[#e5480f]">{a.icon}</span> {a.label}
                </button>
              ))}
            </div>
          </Box>
        </div>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Receiving Notes (Optional): Add notes about packaging condition, remarks, etc." aria-label="Receiving notes" className="h-10 min-w-[240px] flex-1 rounded-sm border border-line bg-surface-2/60 px-3 text-[0.86rem] outline-none focus:border-brand" />
        <button onClick={() => toast.success('Receiving saved', `${d.asn} · ${kg(rec)} received`)} className={outlineBtn}>
          Save Receiving
        </button>
        <button
          onClick={() => {
            if (!got) return toast.error('Nothing received yet', 'Scan or enter at least one item before QC.');
            router.push('/receiving/items');
          }}
          className={primaryBtn}>
          Continue to QC <ArrowRight size={15} />
        </button>
      </section>

      <FormModal
        open={action === 'batch'}
        onClose={() => setAction(null)}
        title="Batch & expiry"
        desc={`Record batch details for ${d.asn}.`}
        primary="Save batch"
        fields={[
          {label: 'SKU', value: items[0].sku, edit: items.map(i => i.sku)},
          {label: 'Batch number', value: '', edit: true, required: true},
          {label: 'Expiry date', value: '', edit: true, required: true},
        ]}
        onPrimary={v => (toast.success('Batch recorded', `${v[0]} · ${v[1]} · exp ${v[2]}`), setAction(null))}
      />
      <FormModal
        open={action === 'temp'}
        onClose={() => setAction(null)}
        title="Temperature check"
        desc={`Required range ${d.temp}.`}
        primary="Save reading"
        fields={[
          {label: 'Probe reading (°C)', value: '4', edit: true, required: true},
          {label: 'Checked at', value: 'Reefer door · pallet P-01', edit: true},
        ]}
        onPrimary={v => {
          const t = Number(v[0]);
          if (Number.isNaN(t)) return toast.error('Enter a number', 'Temperature must be numeric.');
          if (t < 2 || t > 8) toast.error('Out of range', `${t} °C is outside 2 – 8 °C; hold for QC.`);
          else toast.success('Temperature OK', `${t} °C recorded`);
          setAction(null);
        }}
      />
      <FormModal
        open={action === 'evidence'}
        onClose={() => setAction(null)}
        title="Add evidence"
        desc="Attach a note for the photo taken on the scanner."
        primary="Add evidence"
        fields={[
          {label: 'Type', value: 'Packaging condition', edit: ['Packaging condition', 'Damaged goods', 'Seal / lock', 'Temperature log']},
          {label: 'Description', value: '', edit: true, required: true},
        ]}
        onPrimary={v => (setEvidence(n => n + 1), toast.success('Evidence added', v[0]), setAction(null))}
      />
    </div>
  );
}
