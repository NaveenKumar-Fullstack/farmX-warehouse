'use client';
import Image from 'next/image';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, LayoutGrid, RefreshCw, X} from 'lucide-react';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {Modal} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';

/**
 * Generic version of the Figma "guided workflow" screen template (same look as the Order Fulfilment flow):
 * "FarmX / Warehouse Manager / Module / Screen  ·  W-code" crumbs, big title + "Module · code · Client-aligned operational workflow",
 * Today + Screen Flow, optional section heading, body cards, and a "← Previous · NN / i · Next →" footer.
 * Tables, tags and small buttons: reuse RTable / RTd / Tag / SmallBtn / ProductCell from '@/components/refill/RefillKit'.
 */

export type FlowStep = {slug: string; label: string; code: string};
export type FlowConfig = {
  module: string; // "Returns & Reverse Logistics"
  num: string; // "08"
  base: string; // "/returns"  (step href = `${base}/${slug}`, slug '' = base itself)
  steps: readonly FlowStep[];
  prevOut: {label: string; href: string};
  /** null = last module of the app: the footer shows "End of flow". */
  nextOut: {label: string; href: string} | null;
};
export const stepHref = (cfg: FlowConfig, slug: string, q?: string) => `${slug ? `${cfg.base}/${slug}` : cfg.base}${q ? `?${q}` : ''}`;

export function GFPage({cfg, slug, section, sectionSub, sectionSmall, hero, children}: {cfg: FlowConfig; slug: string; section?: string; sectionSub?: string; sectionSmall?: boolean; hero?: ReactNode; children: ReactNode}) {
  const i = cfg.steps.findIndex(s => s.slug === slug);
  const me = cfg.steps[i]!;
  const prev = i > 0 ? {label: cfg.steps[i - 1]!.label, href: stepHref(cfg, cfg.steps[i - 1]!.slug)} : cfg.prevOut;
  const next = i < cfg.steps.length - 1 ? {label: cfg.steps[i + 1]!.label, href: stepHref(cfg, cfg.steps[i + 1]!.slug)} : cfg.nextOut;
  const [range, setRange] = useState('Today');
  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[0.7rem] text-ink-3">
        <span>FarmX / Warehouse Manager /</span>
        <Link href={stepHref(cfg, cfg.steps[0]!.slug)} className="font-semibold text-brand">
          {cfg.module}
        </Link>
        <span className="ml-4">/ {me.label}</span>
        <span className="ml-auto">{me.code}</span>
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">{me.label}</h1>
          <p className="mt-1 text-[0.8rem] text-ink-2">
            {cfg.module} · {me.code} · Client-aligned operational workflow
          </p>
        </div>
        <MiniSelect label="Date range" value={range} options={['Today', 'This week', 'This month']} onChange={setRange} className="w-[114px]" />
        <Link href={stepHref(cfg, cfg.steps[0]!.slug)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.76rem] font-semibold shadow-card hover:border-brand">
          Screen Flow <LayoutGrid size={12} />
        </Link>
      </div>
      {hero}
      {section ? (
        <div>
          <h2 className="text-[1.4rem] font-bold tracking-tight">{section}</h2>
          {sectionSub ? <p className={cn('mt-2 text-ink-2', sectionSmall ? 'text-[0.66rem]' : 'text-[0.84rem]')}>{sectionSub}</p> : null}
        </div>
      ) : null}
      {children}
      <div className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <Link href={prev.href} className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-6 text-[0.84rem] font-semibold shadow-card hover:border-brand">
          <ArrowLeft size={14} /> Previous: {prev.label}
        </Link>
        <div className="min-w-[120px] flex-1 text-center">
          <p className="text-[0.9rem] font-bold">
            {cfg.num} / {i + 1}
          </p>
          <p className="text-[0.7rem] text-ink-3">
            {me.code} · {cfg.module}
          </p>
        </div>
        {next ? (
          <Link href={next.href} className={cn(orangeBtn, 'px-6')}>
            Next: {next.label} <ArrowRight size={14} />
          </Link>
        ) : (
          <span className="px-2 text-[0.76rem] text-ink-3">End of flow</span>
        )}
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-[0.66rem] text-ink-3">
        <span>FarmX Warehouse · 1280px source design · UX prototype / fictional sample data</span>
        <span>Vendor ASN · ERP prepaid · auto FEFO · Super Admin stock adjustments</span>
      </div>
    </div>
  );
}

/** Two-row pill bar linking every step of the module (shown on the first/dashboard step). */
export function GFTabs({cfg}: {cfg: FlowConfig}) {
  const path = usePathname();
  return (
    <nav aria-label={`${cfg.module} screens`} className="flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {cfg.steps.map(s => {
        const href = stepHref(cfg, s.slug);
        const on = path === href;
        return (
          <Link key={s.slug} href={href} aria-current={on ? 'page' : undefined} className={cn('rounded-xl px-4 py-2.5 text-[0.78rem] font-semibold transition', on ? 'bg-surface text-brand shadow-[0_2px_12px_-3px_rgba(0,0,0,.22)]' : 'text-ink-2 hover:text-ink')}>
            {s.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** White card with a bold title row. */
export function GFCard({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-4 shadow-card', className)}>
      {title ? (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h3 className="flex-1 text-[0.95rem] font-bold">{title}</h3>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Numbered step strip with orange arrows; the first step is green. */
export function GFSteps({steps}: {steps: readonly string[]}) {
  return (
    <ol className="flex flex-col gap-2 md:flex-row md:items-center">
      {steps.map((s, i) => (
        <li key={s} className="contents">
          {i ? <ArrowRight size={13} className="mx-auto shrink-0 rotate-90 text-brand md:mx-0 md:rotate-0" /> : null}
          <div className="flex-1 rounded-xl border border-line bg-surface px-3 py-3 text-center shadow-card">
            <span className={cn('mx-auto grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', i === 0 ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{i + 1}</span>
            <p className="mt-1.5 text-[0.74rem] font-semibold">{s}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** KPI tile: soft orange icon, small label, big value, green hint. */
export function GFKpi({label, value, hint, icon}: {label: string; value: ReactNode; hint: string; icon: ReactNode}) {
  return (
    <div className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-5 shadow-card">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">{icon}</span>
      <div>
        <p className="text-[0.74rem] text-ink-2">{label}</p>
        <p className="text-[1.45rem] leading-tight font-bold">{value}</p>
        <p className="mt-1 text-[0.7rem] font-medium text-green">{hint}</p>
      </div>
    </div>
  );
}

/** "FarmX · Guided Process" review dialog (same as the Order Exception modal). */
export function GFModal({open, title, rows, onClose, onConfirm, busy, note, confirmLabel = 'Confirm in Prototype', children}: {open: boolean; title: string; rows?: [string, ReactNode][]; onClose: () => void; onConfirm: () => void; busy?: boolean; note?: string; confirmLabel?: string; children?: ReactNode}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className="max-w-[870px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto bg-[#f7f7f8] p-6 sm:p-7 dark:bg-surface">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[0.72rem] font-bold text-brand">FarmX · Guided Process</p>
            <h2 className="text-[1.4rem] leading-tight font-semibold tracking-tight">{title}</h2>
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold shadow-card hover:border-brand">
            <X size={14} /> Close
          </button>
        </div>
        <div className="mt-4 rounded-2xl bg-surface p-5 shadow-card">
          <h3 className="text-[0.98rem] font-semibold">Review {title} before submitting</h3>
          {rows?.length ? (
            <dl className="mt-1">
              {rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 border-b border-line py-2.5 text-[0.88rem] last:border-0">
                  <dt>{k}</dt>
                  <dd className="text-right font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {children}
          <p className="mt-2 rounded-r-lg border-l-[3px] border-brand bg-[#fff6ee] px-4 py-2.5 text-[0.76rem] text-[#9a4a12] dark:bg-muted dark:text-orange">
            {note ?? 'This is a front-end demonstration. No backend record or approval is created. Vendor/Super Admin authority requirements remain enforced as design guidance.'}
          </p>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <ArrowLeft size={13} /> Back
          </button>
          <button type="button" disabled={busy} onClick={onConfirm} className={cn(orangeBtn, 'h-9 px-6 text-[0.8rem]')}>
            {busy ? 'Confirming…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Hero card: "✓ FarmX Warehouse · Module" kicker, big title, subtitle, warehouse/Today chips, photo with live timestamp. */
export function GFHero({module, title, subtitle}: {module: string; title: string; subtitle: string}) {
  return (
    <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
      <div className="p-5">
        <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
          <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · {module}
        </p>
        <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">{title}</h2>
        <p className="mt-1 text-[0.74rem] text-ink-2">{subtitle}</p>
        <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
          <span className="rounded-md bg-muted px-2.5 py-1">Mother WH – Eluru</span>
          <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">Today</span>
        </div>
      </div>
      <div className="relative hidden min-h-[150px] md:block">
        <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
        <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
          27 Nov 2026, 10:42 AM (2 min ago) <RefreshCw size={11} />
        </span>
      </div>
    </section>
  );
}
