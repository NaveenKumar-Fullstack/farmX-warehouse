'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowUpRight, ChevronDown, Home, LayoutGrid, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import type {RefillData} from '@/repositories/refill.repository';
import {refillRepository} from '@/repositories/refill.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

/** Shared pieces of the Figma "Stock Refill & Procurement" screens (W4.06 – W4.12). */

export const REFILL_TABS = [
  {label: 'Low Stock Alerts', href: '/in-stock/low-stock'},
  {label: 'Monthly Restock List', href: '/in-stock/restock/monthly'},
  {label: 'Stock Planning Dashboard', href: '/in-stock/restock/planning'},
  {label: 'Reorder Rules', href: '/in-stock/restock/rules'},
  {label: 'My Refill Requests', href: '/in-stock/restock/requests'},
  {label: 'Procurement Status / PO Tracking', href: '/in-stock/restock/po'},
  {label: 'Expected PO Deliveries', href: '/in-stock/restock/expected'},
] as const;

const selCls = 'h-11 appearance-none rounded-xl border border-line bg-surface pr-9 pl-3.5 text-[0.9rem] shadow-card outline-none focus:border-brand';

/** Small native select with a chevron (Figma "Today ▾"). */
export function MiniSelect({value, options, onChange, label, className}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string; className?: string}) {
  return (
    <span className={cn('relative inline-flex', className)}>
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(selCls, 'w-full')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

/** "⌂ Stock Refill & Procurement > Low Stock Alerts" + big title + subtitle + "Today" filter. */
export function RefillHeader({title, subtitle, flow, actions}: {title: string; subtitle: string; flow?: boolean; actions?: ReactNode}) {
  const [range, setRange] = useState('Today');
  return (
    <div className="space-y-2">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[0.86rem] text-ink-2">
        <Link href="/dashboard" aria-label="Home" className="hover:text-brand">
          <Home size={15} />
        </Link>
        <Link href="/in-stock/restock" className="hover:text-brand">
          Stock Refill &amp; Procurement
        </Link>
        <span>&gt;</span>
        <span className="font-medium text-brand">{title}</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {actions}
          <MiniSelect label="Date range" value={range} options={['Today', 'This week', 'This month']} onChange={setRange} className="w-[114px]" />
          {flow ? (
            <Link href="/in-stock/restock" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand">
              Screen Flow <LayoutGrid size={13} />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** White pill bar of module tabs; the active one is the orange gradient pill. */
export function RefillTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Refill views" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {REFILL_TABS.map(t => {
        const on = path === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              'shrink-0 rounded-xl px-4 py-2.5 text-[0.82rem] font-semibold transition',
              on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted hover:text-ink',
            )}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** White card with a bold title row. */
export function RefillCard({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5', className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[0.98rem] font-bold tracking-tight">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Light table in the Figma style: grey header band with tiny bold labels, hairline rows. */
export function RTable({head, children, minW = 760}: {head: readonly ReactNode[]; children: ReactNode; minW?: number}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left" style={{minWidth: minW}}>
        <thead className="bg-table-head text-[0.72rem] font-bold text-ink-2">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-2.5 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}
export const RTd = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-2.5 py-3.5 align-middle', className)}>{children}</td>;

const TAG: Record<StatusTone, string> = {
  blue: 'bg-blue-soft text-[#2f5bd3] dark:text-blue',
  green: 'bg-green-soft text-[#128a5c] dark:text-green',
  orange: 'bg-orange-soft text-[#e2551b] dark:text-orange',
  amber: 'bg-[#fff3e4] text-[#b4570d] dark:bg-amber-soft dark:text-amber',
  red: 'bg-red-soft text-red',
  sky: 'bg-sky-soft text-sky',
  purple: 'bg-purple-soft text-purple',
  grey: 'bg-grey-soft text-ink-2',
};
/** Small rectangular status tag (Figma "Low Stock", "Refill needed", "QC Pending"). */
export function Tag({tone = 'blue', children}: {tone?: StatusTone; children: ReactNode}) {
  return <span className={cn('inline-flex rounded-md px-2 py-1 text-[0.74rem] leading-none font-semibold whitespace-nowrap', TAG[tone])}>{children}</span>;
}
export const STATUS_TONE: Record<string, StatusTone> = {
  Approved: 'green',
  'Under Review': 'blue',
  Pending: 'orange',
  'Refill Requested': 'blue',
  Receiving: 'blue',
  'QC Pending': 'orange',
  Scheduled: 'orange',
  'In transit': 'orange',
  'In Transit': 'orange',
  'Refill needed': 'blue',
  'Within limits': 'blue',
};

/** Small white bordered button (Figma "View batch ↗", "Request refill", "PO status"). */
export function SmallBtn({children, href, onClick, arrow}: {children: ReactNode; href?: string; onClick?: () => void; arrow?: boolean}) {
  const cls = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold whitespace-nowrap shadow-card transition hover:border-brand hover:text-brand';
  const body = (
    <>
      {children}
      {arrow ? <ArrowUpRight size={13} /> : null}
    </>
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** Product thumbnail tile + name + wrapped SKU (Figma "Product image & SKU"). */
export function ProductCell({name, sku, emoji}: {name: string; sku: string; emoji: string}) {
  const [a, b] = sku.split(/-(.+)/);
  // The Figma keeps FX-VET-121 / FX-FZ-019 on one line but wraps the other SKUs after "FX-".
  const wrap = !!b && !/^(VET|FZ)-/.test(b);
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-[#fff7f0] text-[1.15rem] shadow-card dark:bg-muted" aria-hidden>
        {emoji}
      </span>
      <div className="min-w-0">
        <p className="text-[0.8rem] font-semibold">{name}</p>
        <p className="text-[0.66rem] leading-tight text-ink-3">
          {wrap ? (
            <>
              {a}-
              <br />
              {b}
            </>
          ) : (
            sku
          )}
        </p>
      </div>
    </div>
  );
}

export const orangeBtn = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] px-5 text-[0.86rem] font-semibold whitespace-nowrap text-white shadow-[0_10px_22px_-10px_#ff5a14] transition hover:brightness-105 disabled:opacity-50';

const fieldCls = 'h-11 w-full appearance-none rounded-xl border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';
function Field({label, children}: {label: string; children: ReactNode}) {
  return (
    <label className="block">
      <span className="mb-2 block text-[0.76rem] font-semibold">{label}</span>
      {children}
    </label>
  );
}
function Sel({value, options, onChange, label}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-9')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

/** Warehouse Manager refill form (product, stock, reorder point, qty, vendor, location, priority, note). */
export function RefillForm({data, initialSku, onBack, onDone, inModal}: {data: RefillData; initialSku?: string; onBack?: () => void; onDone: (id: string) => void; inModal?: boolean}) {
  const first = data.items.find(i => i.sku === initialSku) ?? data.items[0]!;
  const [sku, setSku] = useState(first.sku);
  const item = data.items.find(i => i.sku === sku) ?? first;
  // Figma defaults: 120 available, 500 reorder point, 380 suggested.
  const [stock, setStock] = useState(sku === 'FX-VET-121' ? '120' : String(item.stock));
  const [reorder, setReorder] = useState(String(item.minimum));
  const [qty, setQty] = useState(first.sku === 'FX-VET-121' ? '380' : String(Math.max(first.minimum - first.stock, 0) || first.suggested || 100));
  const [vendor, setVendor] = useState(item.vendor);
  const [location, setLocation] = useState(data.options.locations[0]!);
  const [priority, setPriority] = useState(data.options.priorities[0]!);
  const [note, setNote] = useState(data.options.notes[0]!);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const choose = (next: string) => {
    const it = data.items.find(i => i.sku === next);
    if (!it) return;
    setSku(next);
    setStock(String(it.stock));
    setReorder(String(it.minimum));
    setQty(String(Math.max(it.minimum - it.stock, 0) || it.suggested || 100));
    setVendor(it.vendor);
  };

  const submit = async () => {
    setErr('');
    setBusy(true);
    try {
      const r = await refillRepository.createRequest({sku, qty: Number(qty), vendor, location, priority, note});
      toast.success('Refill request submitted', `${r.id} · sent to Super Admin for approval`);
      onDone(r.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit the request.');
    } finally {
      setBusy(false);
    }
  };
  const points = Array.from(new Set([String(item.minimum), ...data.options.reorderPoints]));
  const vendors = Array.from(new Set([item.vendor, ...data.options.vendors]));

  return (
    <div>
      <div className="grid gap-x-3 gap-y-5 sm:grid-cols-2">
        <Field label="Product">
          <Sel label="Product" value={item.name} options={data.items.map(i => i.name)} onChange={n => choose(data.items.find(i => i.name === n)?.sku ?? sku)} />
        </Field>
        <Field label="Current available stock">
          <input value={stock} onChange={e => setStock(e.target.value)} inputMode="numeric" className={fieldCls} />
        </Field>
        <Field label="Reorder point">
          <Sel label="Reorder point" value={reorder} options={points} onChange={setReorder} />
        </Field>
        <Field label="Suggested refill quantity">
          <input value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={fieldCls} />
        </Field>
        <Field label="Preferred vendor">
          <Sel label="Preferred vendor" value={vendor} options={vendors} onChange={setVendor} />
        </Field>
        <Field label="Receiving location">
          <Sel label="Receiving location" value={location} options={data.options.locations} onChange={setLocation} />
        </Field>
        <Field label="Priority">
          <Sel label="Priority" value={priority} options={data.options.priorities} onChange={setPriority} />
        </Field>
        <Field label="Manager note">
          <Sel label="Manager note" value={note} options={data.options.notes} onChange={setNote} />
        </Field>
      </div>
      {err ? <p className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.84rem] text-red">{err}</p> : null}
      <div className={cn('mt-7 flex items-center gap-3', inModal ? 'justify-between' : 'justify-end')}>
        {onBack ? (
          <button type="button" onClick={onBack} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[0.84rem] font-semibold shadow-card hover:border-brand">
            ← Back
          </button>
        ) : null}
        <button type="button" disabled={busy} onClick={submit} className={orangeBtn}>
          {busy ? 'Submitting…' : 'Submit'}
        </button>
      </div>
    </div>
  );
}

/** Product label shown in the form's product select. */
export const productLabel = (data: RefillData, sku: string) => data.items.find(i => i.sku === sku)?.name ?? sku;

/** "Create Refill Request" dialog (Figma W4.08 modal). */
export function RefillModal({open, data, sku, onClose, onDone}: {open: boolean; data: RefillData; sku?: string; onClose: () => void; onDone: (id: string) => void}) {
  return (
    <Modal open={open} onClose={onClose} label="Create Refill Request" className="max-w-[870px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-6 sm:p-8">
        <div className="mb-5 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.6rem] leading-tight font-bold tracking-tight">Create Refill Request</h2>
            <p className="mt-1.5 text-[0.72rem] text-ink-2">Request based on auto-configured minimum stock logic; manager cannot place or approve PO.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <X size={14} /> Close
          </button>
        </div>
        {open ? <RefillForm data={data} initialSku={sku} onBack={onClose} onDone={onDone} inModal /> : null}
      </div>
    </Modal>
  );
}
