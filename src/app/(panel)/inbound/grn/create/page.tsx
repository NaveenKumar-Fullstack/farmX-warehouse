'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {Check, CloudUpload, Package, Truck, UserSquare2, X} from 'lucide-react';
import {Box, Chip, GridTable, PageCard, StagePills, ghostBtn, grnCrumbs, outlineBtn, primaryBtn} from '@/components/inbound/RecvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {MOCK_CREATE_GRN} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type Item = (typeof MOCK_CREATE_GRN.items)[number];
const field = 'h-9 w-full rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
const PLATE = /^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}$/;
const n2 = (n: number) => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});

function F({label, req, error, children}: {label: string; req?: boolean; error?: string; children: ReactNode}) {
  return (
    <div>
      <p className="mb-1 text-[0.84rem] font-medium">
        {label}
        {req ? <span className="text-red"> *</span> : null}
      </p>
      {children}
      {error ? <p className="mt-0.5 text-[0.76rem] text-red">{error}</p> : null}
    </div>
  );
}
const Ro = ({k, v, accent}: {k: string; v: string; accent?: boolean}) => (
  <div className="flex items-center justify-between gap-3 py-1 text-[0.84rem]">
    <span className="text-ink-2">{k}</span>
    <b className={cn(accent && 'text-[#c2410c] dark:text-orange')}>{v}</b>
  </div>
);

/** Figma "Create GRN (Goods Received Note)". */
export default function CreateGrnPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.grnForm);
  const d = res.data;
  const [f, setF] = useState({supplier: '', po: '', cn: '', date: '', wh: '', vehicle: '', driver: '', dock: ''});
  const [items, setItems] = useState<Item[]>([]);
  const [files, setFiles] = useState<{name: string; size: string}[]>([]);
  const [tried, setTried] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!d) return;
    setF({supplier: d.suppliers[0], po: d.pos[0], cn: d.consignment, date: d.date, wh: d.warehouses[0], vehicle: d.vehicle, driver: d.driver, dock: d.docks[2]});
    setItems(d.items);
    setFiles(d.attachments);
  }, [d]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !items.length) return <PageSkeleton />;

  const set = (k: keyof typeof f) => (e: {target: {value: string}}) => setF(p => ({...p, [k]: e.target.value}));
  const setQty = (sku: string, k: 'received' | 'accepted', v: string) =>
    setItems(p =>
      p.map(i => {
        if (i.sku !== sku) return i;
        const n = Math.max(0, Number(v.replace(/[^0-9.]/g, '')) || 0);
        return k === 'received' ? {...i, received: n, accepted: Math.min(i.accepted, n)} : {...i, accepted: Math.min(n, i.received)};
      }),
    );
  const ordered = items.reduce((t, i) => t + i.ordered, 0);
  const accepted = items.reduce((t, i) => t + i.accepted, 0);
  const variance = accepted - ordered;
  const errors = {
    cn: !f.cn.trim() ? 'Consignment No. is required' : '',
    date: !f.date ? 'GRN date is required' : '',
    vehicle: !PLATE.test(f.vehicle.trim().toUpperCase()) ? 'Enter a valid vehicle number, e.g. MH12AB4567' : '',
  };
  const err = (k: keyof typeof errors) => (tried ? errors[k] : '');

  const addItem = () => {
    const k = items.length + 1;
    setItems(p => [...p, {sku: `SKU-VEG-${String(k).padStart(3, '0')}`, name: 'New item', grade: 'Grade A', ordered: 100, received: 100, accepted: 100, batch: `NB25031${k}A`, expiry: '30 Apr 2025', qc: 'Review'}]);
    toast.success('Item added', 'Edit the received and accepted quantities.');
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs('Create GRN').map((c, i) => (i === 1 ? {...c, href: '/inbound/consignments'} : c))} title="Create GRN (Goods Received Note)" subtitle="Record accepted stock against a verified ASN and receiving.">
        <StagePills className="mt-3" labels={['ASN', 'Gate Entry', 'Receiving & QC', '4 · GRN', '5 · QR', '6 · Put-away']} current={3} />
      </PageCard>

      <div className="grid gap-4 lg:grid-cols-3">
        <Box title={<span className="flex items-center gap-2 text-[1rem]"><Package size={16} className="text-[#c2410c]" /> Supplier &amp; Order Details</span>}>
          <div className="space-y-3">
            <F label="Supplier Name" req>
              <select value={f.supplier} onChange={set('supplier')} className={field}>
                {d.suppliers.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </F>
            <Ro k="Supplier Code" v={d.supplierCodes[f.supplier] ?? '—'} />
            <F label="Purchase Order (PO)" req>
              <select value={f.po} onChange={set('po')} className={field}>
                {d.pos.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </F>
            <Ro k="ASN Number" v={d.asn} accent />
          </div>
        </Box>
        <Box title={<span className="flex items-center gap-2 text-[1rem]"><Truck size={16} className="text-[#c2410c]" /> Consignment &amp; Receiving Details</span>}>
          <div className="space-y-3">
            <F label="Consignment No." req error={err('cn')}>
              <input value={f.cn} onChange={set('cn')} aria-invalid={!!err('cn') || undefined} className={cn(field, err('cn') && 'border-red')} />
            </F>
            <Ro k="Receiving Ref." v={d.receiving} />
            <F label="GRN Date" req error={err('date')}>
              <input type="date" value={f.date} onChange={set('date')} className={cn(field, err('date') && 'border-red')} />
            </F>
            <F label="Warehouse" req>
              <select value={f.wh} onChange={set('wh')} className={field}>
                {d.warehouses.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </F>
          </div>
        </Box>
        <Box title={<span className="flex items-center gap-2"><UserSquare2 size={17} className="text-[#c2410c]" /> Vehicle &amp; Driver Details</span>}>
          <div className="space-y-3">
            <F label="Vehicle No." req error={err('vehicle')}>
              <input value={f.vehicle} onChange={set('vehicle')} aria-invalid={!!err('vehicle') || undefined} className={cn(field, err('vehicle') && 'border-red')} />
            </F>
            <F label="Driver Name">
              <input value={f.driver} onChange={set('driver')} className={field} />
            </F>
            <Ro k="Gate Entry No." v={d.gate} />
            <F label="Dock No.">
              <select value={f.dock} onChange={set('dock')} className={field}>
                {d.docks.map(s => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </F>
          </div>
        </Box>
      </div>

      <Box
        title="Received Items"
        right={
          <div className="flex flex-wrap gap-2">
            <button onClick={addItem} className={cn(ghostBtn, 'h-8 px-3 text-[0.8rem]')}>
              + Add Item
            </button>
            <button onClick={() => toast.success('Scanner ready', 'Scan a pallet label to fill the line.')} className={cn(ghostBtn, 'h-8 px-3 text-[0.8rem]')}>
              Scan Barcode
            </button>
            <button onClick={() => (setItems(d.items), toast.success('Imported from ASN', `${d.items.length} lines from ${d.asn}`))} className={cn(ghostBtn, 'h-8 px-3 text-[0.8rem]')}>
              Import from ASN
            </button>
          </div>
        }>
        <GridTable head={['SKU Code', 'Product / Item', 'UoM', 'Ordered Qty', 'Received Qty', 'Accepted Qty', 'Variance', 'Batch No.', 'Expiry Date', 'QC Status', '']} min={920}>
          {items.map(i => {
            const v = i.accepted - i.ordered;
            return (
              <tr key={i.sku}>
                <td className="px-3 py-2 font-bold whitespace-nowrap">{i.sku}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden className="size-8 shrink-0 rounded-full border border-line" />
                    <span>
                      <span className="block">{i.name}</span>
                      <span className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{i.grade}</span>
                    </span>
                  </span>
                </td>
                <td className="px-3 py-2">Kg</td>
                <td className="px-3 py-2">{n2(i.ordered)}</td>
                <td className="px-3 py-2">
                  <input type="number" min={0} value={i.received} onChange={e => setQty(i.sku, 'received', e.target.value)} aria-label={`Received quantity ${i.sku}`} className={cn(field, 'w-[84px] px-2')} />
                </td>
                <td className="px-3 py-2">
                  <input type="number" min={0} max={i.received} value={i.accepted} onChange={e => setQty(i.sku, 'accepted', e.target.value)} aria-label={`Accepted quantity ${i.sku}`} className={cn(field, 'w-[84px] px-2')} />
                </td>
                <td className={cn('px-3 py-2 font-semibold', v < 0 ? 'text-[#b42318]' : v > 0 ? 'text-[#0f6b4f] dark:text-green' : '')}>{v > 0 ? `+${n2(v)}` : n2(v)}</td>
                <td className="px-3 py-2">{i.batch}</td>
                <td className="px-3 py-2 whitespace-nowrap">{i.expiry}</td>
                <td className="px-3 py-2">{i.qc === 'Passed' ? <Chip tone="green" check>Passed</Chip> : <Chip tone="amber">Review</Chip>}</td>
                <td className="px-2 py-2">
                  <button onClick={() => (items.length > 1 ? setItems(p => p.filter(x => x.sku !== i.sku)) : toast.error('At least one item is required'))} aria-label={`Remove ${i.sku}`} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-red-soft hover:text-red">
                    <X size={14} />
                  </button>
                </td>
              </tr>
            );
          })}
        </GridTable>
      </Box>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.05fr]">
        <Box title="GRN Summary">
          <div className="grid grid-cols-3 gap-3">
            {[
              ['Ordered Qty', `${n2(ordered)} Kg`, ''],
              ['Accepted Qty', `${n2(accepted)} Kg`, ''],
              ['Variance', `${variance > 0 ? '+' : ''}${n2(variance)} Kg`, 'v'],
            ].map(([k, v, t]) => (
              <div key={k} className={cn('rounded-xl border border-line p-3', t && (variance === 0 ? 'bg-[#f2fbf7] dark:bg-green-soft/30' : 'bg-[#fffaf0] dark:bg-amber-soft/30'))}>
                <p className={cn('text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2', t && variance === 0 && 'text-[#0f6b4f] dark:text-green')}>{k}</p>
                <p className="text-[1.15rem] font-semibold">{v}</p>
              </div>
            ))}
          </div>
        </Box>
        <Box title="Attachments (Optional)">
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <ul className="space-y-2">
              {files.map(a => (
                <li key={a.name} className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[0.84rem]">
                  <span className="min-w-0 flex-1 truncate">{a.name}</span>
                  <span className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{a.size}</span>
                  <button onClick={() => setFiles(p => p.filter(x => x.name !== a.name))} aria-label={`Remove ${a.name}`} className="text-ink-3 hover:text-red">
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
            <button onClick={() => fileRef.current?.click()} className="flex min-h-[72px] items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-[0.84rem] font-semibold text-ink-2 hover:border-brand">
              <CloudUpload size={15} className="text-[#e5480f]" /> Upload Files
            </button>
            <input
              ref={fileRef}
              type="file"
              hidden
              multiple
              accept=".pdf,image/png,image/jpeg"
              onChange={e => {
                const picked = [...(e.target.files ?? [])];
                e.target.value = '';
                const ok = picked.filter(x => x.size <= 10 * 1024 * 1024);
                if (ok.length < picked.length) toast.error('Some files skipped', 'Maximum 10 MB per file.');
                setFiles(p => [...p, ...ok.map(x => ({name: x.name, size: x.size > 1048576 ? `${(x.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(x.size / 1024))} KB`}))]);
              }}
            />
          </div>
        </Box>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => router.push('/inbound/grn')} className={ghostBtn}>
          Cancel
        </button>
        <span className="flex-1" />
        <button onClick={() => toast.success('Draft saved', `${f.cn} · ${items.length} lines`)} className={outlineBtn}>
          Save Draft
        </button>
        <button
          onClick={() => {
            setTried(true);
            const first = Object.values(errors).find(Boolean);
            if (first) return toast.error('Check the form', first);
            if (items.some(i => i.qc === 'Review')) toast.success('Submitted with QC review', 'Lines under review need approval.');
            else toast.success('GRN submitted', `${f.cn} · ${n2(accepted)} Kg accepted`);
            router.push('/inbound/grn/GRN-2025-01486');
          }}
          className={primaryBtn}>
          <Check size={15} /> Submit GRN
        </button>
      </div>
    </div>
  );
}
