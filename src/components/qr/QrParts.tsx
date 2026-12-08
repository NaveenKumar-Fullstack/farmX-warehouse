'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import QRCode from 'qrcode';
import {ChevronDown, ChevronLeft, ChevronRight, type LucideIcon} from 'lucide-react';
import {Crumbs} from '@/components/inbound/InboundParts';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';

/** W7 module pages (the Figma shows them as the QR Labels sub-menu). */
export const QR_NAV = [
  {label: 'QR Label Queue', href: '/qr-label/queue'},
  {label: 'Label Hierarchy', href: '/qr-label/hierarchy'},
  {label: 'Generate QR', href: '/qr-label/generate'},
  {label: 'Print Preview', href: '/qr-label/print'},
  {label: 'Generated Labels', href: '/qr-label/labels'},
  {label: 'Printed Label Details', href: '/qr-label/printed'},
  {label: 'Label Completion', href: '/qr-label/complete'},
  {label: 'Vendor Barcode / GS1', href: '/qr-label/gs1'},
  {label: 'Relabel & Repack', href: '/qr-label/relabel'},
] as const;

/** Breadcrumb, module sub-menu, orange icon tile, title and right-side actions. */
export function QrHeader({icon: Icon, title, subtitle, crumb, children}: {icon: LucideIcon; title: string; subtitle: string; crumb?: string; children?: ReactNode}) {
  const path = usePathname();
  return (
    <div className="space-y-4">
      <Crumbs items={[{label: 'Warehouse', href: '/inbound'}, {label: 'QR Labels', href: '/qr-label/queue'}, {label: crumb ?? title}]} />
      <nav aria-label="QR labels" className="thin-scroll -mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {QR_NAV.map(n => {
          const on = path === n.href;
          return (
            <Link key={n.href} href={n.href} aria-current={on ? 'page' : undefined} className={cn('shrink-0 rounded-lg px-3 py-1.5 text-[0.82rem] font-medium whitespace-nowrap transition', on ? 'bg-[#0f3d2e] text-white' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_320px] items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#d9480f] text-white">
            <Icon size={21} />
          </span>
          <div className="min-w-0">
            <h1 className="text-[clamp(1.4rem,2.4vw,1.65rem)] leading-tight font-semibold tracking-tight">{title}</h1>
            <p className="text-[0.9rem] text-ink-2">{subtitle}</p>
          </div>
        </div>
        {children ? <div className="flex flex-wrap items-center gap-2.5">{children}</div> : null}
      </div>
    </div>
  );
}

export const qrBtn = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 text-[0.9rem] font-semibold transition hover:border-[#d9480f] hover:text-[#d9480f] disabled:pointer-events-none disabled:opacity-50';
export const qrPrimary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#d9480f] px-4 text-[0.9rem] font-semibold text-white shadow-[0_8px_18px_-10px_#d9480f] transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-50';
export const qrCard = 'rounded-2xl border border-line bg-surface shadow-card';

/** Orange pill tabs ("Pending (14)"). */
export function QrTabs<K extends string>({tabs, value, onChange}: {tabs: readonly {id: K; label: string; count?: number}[]; value: K; onChange: (k: K) => void}) {
  return (
    <div role="tablist" className="thin-scroll flex gap-2 overflow-x-auto">
      {tabs.map(t => {
        const on = t.id === value;
        return (
          <button key={t.id} role="tab" aria-selected={on} onClick={() => onChange(t.id)} className={cn('h-10 shrink-0 rounded-full px-4 text-[0.92rem] font-medium whitespace-nowrap transition', on ? 'bg-[#d9480f] font-semibold text-white shadow-[0_8px_18px_-10px_#d9480f]' : 'text-ink-2 hover:bg-muted')}>
            {t.label}
            {t.count !== undefined ? ` (${t.count})` : ''}
          </button>
        );
      })}
    </div>
  );
}

/** Native select styled like the Figma filter dropdowns. */
export function QrSelect({value, onChange, options, label, className}: {value: string; onChange: (v: string) => void; options: readonly (string | {value: string; label: string})[]; label: string; className?: string}) {
  return (
    <span className={cn('relative inline-flex h-10 min-w-0 items-center', className)}>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} className="h-full w-full min-w-0 appearance-none rounded-lg border border-line bg-surface pr-9 pl-3 text-[0.88rem] outline-none focus:border-[#d9480f]">
        {options.map(o => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 text-ink-2" />
    </span>
  );
}

/** Real, scannable QR for a payload (rendered client-side as SVG). */
export function QrImg({value, className}: {value: string; className?: string}) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toString(value, {type: 'svg', margin: 0, errorCorrectionLevel: 'M'}).then(s => alive && setSvg(s));
    return () => {
      alive = false;
    };
  }, [value]);
  return <span role="img" aria-label={`QR code ${value}`} className={cn('block [&>svg]:size-full', !svg && 'skeleton', className)} dangerouslySetInnerHTML={{__html: svg}} />;
}

/** Number pager with ellipsis ("1 2 3 … 108"). */
export function QrPager({page, pages, onPage}: {page: number; pages: number; onPage: (p: number) => void}) {
  const nums = Array.from({length: pages}, (_, i) => i + 1).filter(n => n <= 3 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav aria-label="Pages" className="flex items-center gap-1.5">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page" className="grid size-8 place-items-center rounded-lg border border-line disabled:opacity-40">
        <ChevronLeft size={15} />
      </button>
      {nums.map((n, i) => (
        <span key={n} className="flex items-center gap-1.5">
          {i > 0 && n - nums[i - 1]! > 1 ? <span className="px-1 text-ink-3">…</span> : null}
          <button onClick={() => onPage(n)} aria-current={n === page ? 'page' : undefined} className={cn('grid h-8 min-w-8 place-items-center rounded-lg px-2 text-[0.86rem]', n === page ? 'bg-[#d9480f] font-semibold text-white' : 'hover:bg-muted')}>
            {n}
          </button>
        </span>
      ))}
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page" className="grid size-8 place-items-center rounded-lg border border-line disabled:opacity-40">
        <ChevronRight size={15} />
      </button>
    </nav>
  );
}

/** Small icon dialog used by the verification and reprint flow (W7.06). */
export function QrDialog({open, onClose, icon: Icon, tone, title, children, actions}: {open: boolean; onClose: () => void; icon: LucideIcon; tone: 'red' | 'orange' | 'green'; title: string; children: ReactNode; actions: ReactNode}) {
  const t = {red: 'bg-red-soft text-red', orange: 'bg-orange-soft text-[#d9480f]', green: 'bg-green-soft text-green'}[tone];
  return (
    <Modal open={open} onClose={onClose} label={title} className="max-w-[400px] p-5">
      <div className="flex items-start justify-between">
        <span className={cn('grid size-11 place-items-center rounded-full', t)}>
          <Icon size={20} />
        </span>
        <ModalClose onClick={onClose} />
      </div>
      <h2 className="mt-3 text-[1.1rem] font-semibold">{title}</h2>
      <div className="mt-1 text-[0.9rem] text-ink-2">{children}</div>
      <div className="mt-5 flex justify-end gap-2.5">{actions}</div>
    </Modal>
  );
}

export const QR_FOOTER = 'FarmX · W7 Warehouse QR Labeling · Sample data · Warehouse selection is a visual context; labels are kept in this browser session until the API is connected.';
