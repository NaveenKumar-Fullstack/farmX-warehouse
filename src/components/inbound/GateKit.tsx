'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeft, Check, ChevronRight, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';

/** Figma gate-flow modal: big title, × tile, grey filled fields, Cancel + orange primary. */
export interface ModalField {
  label: string;
  value: string;
  required?: boolean;
  /** Editable text, or a list of options for a select. Read-only otherwise. */
  edit?: boolean | readonly string[];
}
export function FormModal({
  open,
  onClose,
  title,
  desc,
  fields,
  primary,
  onPrimary,
  cancel = 'Cancel',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  desc: string;
  fields: readonly ModalField[];
  primary: string;
  onPrimary: (values: string[]) => void;
  cancel?: string;
}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className="max-w-[560px]">
      {open ? <FormModalBody {...{onClose, title, desc, fields, primary, onPrimary, cancel}} /> : null}
    </Modal>
  );
}
function FormModalBody({onClose, title, desc, fields, primary, onPrimary, cancel}: {onClose: () => void; title: string; desc: string; fields: readonly ModalField[]; primary: string; onPrimary: (v: string[]) => void; cancel: string}) {
  const [vals, setVals] = useState(() => fields.map(f => f.value));
  const [tried, setTried] = useState(false);
  const missing = fields.some((f, i) => f.required && !vals[i].trim());
  const fieldCls = 'h-[42px] w-full rounded-lg border border-line bg-surface-2 px-3 text-[0.95rem] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
  return (
    <form
      className="thin-scroll max-h-[94vh] overflow-y-auto p-6 sm:p-7"
      onSubmit={e => {
        e.preventDefault();
        setTried(true);
        if (!missing) onPrimary(vals);
      }}>
      <div className="flex items-start gap-4">
        <h2 className="flex-1 text-[1.6rem] leading-tight font-bold tracking-tight">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
          <X size={16} strokeWidth={2.6} />
        </button>
      </div>
      <p className="mt-4 text-[0.98rem] text-ink-2">{desc}</p>
      <div className="mt-4 space-y-4">
        {fields.map((f, i) => {
          const id = `fm-${i}`;
          const bad = tried && f.required && !vals[i].trim();
          const set = (v: string) => setVals(p => p.map((x, j) => (j === i ? v : x)));
          return (
            <div key={f.label}>
              <label htmlFor={id} className="mb-1.5 block text-[0.95rem] font-semibold">
                {f.label}
                {f.required ? ' *' : ''}
              </label>
              {Array.isArray(f.edit) ? (
                <select id={id} value={vals[i]} onChange={e => set(e.target.value)} className={fieldCls}>
                  {f.edit.map(o => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input id={id} value={vals[i]} readOnly={!f.edit} onChange={e => set(e.target.value)} aria-invalid={bad || undefined} className={cn(fieldCls, !f.edit && 'cursor-default focus:ring-0', bad && 'border-red')} />
              )}
              {bad ? <p className="mt-1 text-[0.8rem] text-red">{f.label} is required.</p> : null}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onClose} className="h-[42px] min-w-[150px] rounded-lg bg-surface-2 px-5 font-semibold hover:bg-muted">
          {cancel}
        </button>
        <button type="submit" className="h-[42px] min-w-[150px] flex-1 rounded-lg bg-brand px-5 font-semibold text-white hover:brightness-105 sm:max-w-[240px]">
          {primary}
        </button>
      </div>
    </form>
  );
}

/** Inbound module tab bar (Expected Shipments … QR & Labels). */
const INBOUND_TABS = [
  {label: 'Expected Shipments', href: '/inbound/expected'},
  {label: 'Vendor ASN & Docs', href: '/inbound/asn-review', match: ['/gate/asn']},
  {label: 'Gate Entry & Weighbridge', href: '/gate', match: ['/gate/entry', '/gate/documents', '/gate/weighbridge', '/gate/variance', '/gate/approval', '/gate/pass']},
  {label: 'Dock Scheduling', href: '/gate/dock'},
  {label: 'Receiving & Count', href: '/receiving', match: ['/receiving/verify', '/receiving/blind', '/receiving/live', '/receiving/workspace', '/receiving/items', '/receiving/inspection']},
  {label: 'Damage & Variance', href: '/receiving/variances'},
  {label: 'QC & GRN', href: '/receiving/quality'},
  {label: 'QR & Labels', href: '/qr-label'},
] as const;
export function InboundTabs({className}: {className?: string}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Inbound sections" className={cn('no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card', className)}>
      {INBOUND_TABS.map(t => {
        const on = pathname === t.href || ('match' in t && t.match.some(m => pathname.startsWith(m)));
        return (
          <Link
            key={t.label}
            href={t.href}
            aria-current={on ? 'page' : undefined}
            className={cn('inline-flex h-10 min-w-max items-center rounded-xl px-4 text-[0.92rem] font-semibold transition', on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** "← BACK TO DASHBOARD" */
export const BackLink = ({href = '/inbound/dashboard', children = 'Back to dashboard'}: {href?: string; children?: ReactNode}) => (
  <Link href={href} className="inline-flex items-center gap-1.5 text-[0.74rem] font-semibold tracking-[0.12em] text-ink-2 uppercase hover:text-brand">
    <ArrowLeft size={13} /> {children}
  </Link>
);

/** Home › Inbound Operations › Gate & Dock Scheduling › Page */
export function FlowCrumbs({items}: {items: readonly {label: string; href?: string}[]}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[0.86rem] text-ink-2">
      {items.map((c, i) => (
        <span key={c.label} className="flex items-center gap-1.5">
          {i > 0 ? <ChevronRight size={13} className="text-ink-3" /> : null}
          {c.href ? (
            <Link href={c.href} className="hover:text-brand">
              {c.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-semibold text-ink">
              {c.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
export const gateCrumbs = (page: string, middle = 'Gate & Dock Scheduling') => [
  {label: 'Home', href: '/dashboard'},
  {label: 'Inbound Operations', href: '/inbound/dashboard'},
  {label: middle, href: '/gate'},
  {label: page},
];

/** White header card: breadcrumb, orange icon tile, big title, subtitle, right slot. */
export function FlowHead({crumbs, icon, title, subtitle, right, tone = 'orange'}: {crumbs: readonly {label: string; href?: string}[]; icon: ReactNode; title: string; subtitle: string; right?: ReactNode; tone?: 'orange' | 'soft'}) {
  return (
    <section className="rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start gap-5">
        <div className="min-w-0 flex-1 basis-[420px]">
          <FlowCrumbs items={crumbs} />
          <div className="mt-3 flex items-start gap-4">
            <span className={cn('mt-1 grid size-12 shrink-0 place-items-center rounded-xl', tone === 'orange' ? 'bg-[linear-gradient(180deg,#ff9a4d,#ff6a1f)] text-white shadow-[0_8px_18px_-8px_#ff6a1f]' : 'bg-orange-soft text-[#a24a12]')}>{icon}</span>
            <div className="min-w-0">
              <h1 className="text-[clamp(1.6rem,2.8vw,2.15rem)] leading-tight font-bold tracking-tight">{title}</h1>
              <p className="mt-1 text-[0.98rem] text-ink-2">{subtitle}</p>
            </div>
          </div>
        </div>
        {right}
      </div>
    </section>
  );
}

/** Arrival Details ✓ · Documents ✓ · Weighbridge ✓ · Gate Variance · Dock Assign */
const FLOW = [
  {label: 'Arrival Details', href: '/gate/entry'},
  {label: 'Documents', href: '/gate/documents'},
  {label: 'Weighbridge', href: '/gate/weighbridge'},
  {label: 'Gate Variance', href: '/gate/variance'},
  {label: 'Dock Assign', href: '/gate/dock'},
] as const;
export function FlowChecks({current}: {current: number}) {
  return (
    <nav aria-label="Gate steps" className="flex max-w-[470px] flex-wrap gap-2">
      {FLOW.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <Link
            key={s.label}
            href={s.href}
            aria-current={on ? 'step' : undefined}
            className={cn(
              'inline-flex h-[34px] items-center gap-1 rounded-lg border px-3 text-[0.84rem] font-semibold transition',
              done ? 'border-green/20 bg-green-soft text-[#0f6b4f] dark:text-green' : on ? 'border-brand bg-orange-soft text-[#b4430d] ring-2 ring-brand/15 dark:text-orange' : 'border-line bg-surface-2 text-ink-2 hover:text-ink',
            )}>
            {s.label}
            {done ? <Check size={13} strokeWidth={3} /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

/** Small uppercase label / bold value pair. */
export const KV = ({k, v, className}: {k: string; v: ReactNode; className?: string}) => (
  <div className={className}>
    <p className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">{k}</p>
    <p className="mt-0.5 text-[0.98rem] font-bold">{v}</p>
  </div>
);

/** Label-left / value-right line with a hairline divider. */
export const Line = ({k, v, className}: {k: ReactNode; v: ReactNode; className?: string}) => (
  <div className={cn('flex items-center justify-between gap-4 border-b border-line py-3 last:border-0', className)}>
    <span className="text-[0.92rem] text-ink-2">{k}</span>
    <span className="text-right text-[0.95rem] font-semibold">{v}</span>
  </div>
);

/** Card with a header row (icon + title + right badge). */
export function Card({title, icon, badge, children, className}: {title?: ReactNode; icon?: ReactNode; badge?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-5 shadow-card', className)}>
      {title ? (
        <div className="mb-4 flex items-center gap-2.5">
          {icon ? <span className="shrink-0 text-brand">{icon}</span> : null}
          <h2 className="min-w-0 flex-1 text-[1.15rem] font-semibold tracking-tight">{title}</h2>
          {badge}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Numbered page boxes (‹ 1 2 3 4 5 ›). */
export function BoxPages({page, pages, onPage, total, label}: {page: number; pages: number; onPage: (p: number) => void; total?: string; label?: string}) {
  const box = 'grid size-9 place-items-center rounded-md border text-[0.86rem] font-medium disabled:opacity-40';
const idle = 'border-line bg-surface';
  return (
    <div className="flex flex-wrap items-center gap-3 pt-4">
      {total ? <p className="flex-1 text-[0.88rem] text-ink-2">{total}</p> : null}
      <div className="ml-auto flex gap-1.5" role="navigation" aria-label={label ?? 'Pages'}>
        <button className={cn(box, idle)} disabled={page === 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          ‹
        </button>
        {Array.from({length: pages}, (_, i) => i + 1).map(p => (
          <button key={p} onClick={() => onPage(p)} aria-current={p === page ? 'page' : undefined} className={cn(box, p === page ? 'border-brand bg-brand text-white' : idle)}>
            {p}
          </button>
        ))}
        <button className={cn(box, idle)} disabled={page === pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          ›
        </button>
      </div>
    </div>
  );
}
