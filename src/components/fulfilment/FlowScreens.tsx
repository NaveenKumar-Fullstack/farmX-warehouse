'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Check} from 'lucide-react';
import {orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {FlowException, FlowOrder} from '@/mocks/fulfilment-flow.mock';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import {toast} from '@/store';
import {FlowCard, flowHref, FlowPage, type FlowSlug, GuidedModal, OrderRegister, StageTag} from './FlowKit';

/** Shared bodies for the simpler guided screens (W3.06 – W3.19). */

const useFlow = () => useResource(fulfilmentFlowRepository.data);
const wrapSku = (s: string) => s.replace(/^FX-(?=(FD|BIO))/, 'FX-\n');
const wrapCode = (s: string) => s.replace(/^PLT-/, 'PLT-\n').replace(/^(LF-050)-/, '$1\n-').replace(/^BMP-/, 'BMP-\n');

/** Assign Tasks (W3.06) and Processing Orders (W3.07): picker task table + "Open pick list". */
export function TaskScreen({slug, section}: {slug: FlowSlug; section: string}) {
  const router = useRouter();
  const res = useFlow();
  const [open, setOpen] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <FlowPage slug={slug} section={section} sectionSub="Warehouse Manager confirms order assignment; picker receives a product image, pallet and bin." sectionSmall>
      <FlowCard
        title="Assigned orders"
        action={
          <button type="button" onClick={() => setOpen(true)} className={orangeBtn}>
            Open pick list
          </button>
        }>
        <RTable head={['Order', 'Item & photo', 'Batch', 'Pallet', 'Staff', 'Status']}>
          {d.orders.map(o => (
            <tr key={o.id}>
              <RTd>{o.id}</RTd>
              <RTd>
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-[#fff7f0] text-[1.1rem] shadow-card dark:bg-muted" aria-hidden>
                    {o.emoji}
                  </span>
                  <div>
                    <p className="text-[0.8rem] font-semibold">{o.product}</p>
                    <p className="text-[0.66rem] leading-tight whitespace-pre-line text-ink-3">{wrapSku(o.sku)}</p>
                  </div>
                </div>
              </RTd>
              <RTd className="whitespace-pre-line">{wrapCode(o.batch)}</RTd>
              <RTd className="whitespace-pre-line">{wrapCode(o.pallet)}</RTd>
              <RTd>{o.staff}</RTd>
              <RTd>
                <StageTag stage={o.stage} />
              </RTd>
            </tr>
          ))}
        </RTable>
      </FlowCard>
      <GuidedModal
        open={open}
        title="Pick List"
        onClose={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          toast.success('Pick list sent', `${d.orders.length} orders sent to pickers' handhelds`);
          router.push('/pick-pack');
        }}
        rows={d.orders.map(o => [`${o.id} · ${o.staff}`, `${o.product} · ${o.pallet}`] as [string, string])}
      />
    </FlowPage>
  );
}

/** Dispatched (W3.08), Delivered (W3.09-10) and Scheduled / Bulk (W3.17, W3.19) order registers. */
export function RegisterScreen({slug, section, sectionSub, title, tracking}: {slug: FlowSlug; section: string; sectionSub: string; title: string; tracking?: boolean}) {
  const router = useRouter();
  const res = useFlow();
  const [view, setView] = useState<FlowOrder | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <FlowPage slug={slug} section={section} sectionSub={sectionSub}>
      <div>
        <FlowCard title={title}>
          <OrderRegister orders={d.orders} onOpen={setView} />
        </FlowCard>
        {tracking ? (
          <button type="button" onClick={() => router.push('/dispatch')} className={cn(orangeBtn, 'mt-0 px-5')}>
            Delivery tracking
          </button>
        ) : null}
      </div>
      <GuidedModal
        open={!!view}
        title="Open Order"
        onClose={() => setView(null)}
        onConfirm={() => view && router.push(flowHref('allocation', view.id))}
        rows={
          view
            ? [
                ['Reference', view.id],
                ['Customer / PIN', `${view.customer} · ${view.pin}`],
                ['Warehouse', view.warehouse],
                ['Stage', view.stage],
                ['Item', `${view.product} · ${view.batch}`],
              ]
            : []
        }
      />
    </FlowPage>
  );
}

const RISK_TONE = {High: 'blue', Medium: 'blue', Low: 'grey'} as const;

/** Order Exceptions (W3.11) and Order Holds (W3.15). */
export function ExceptionScreen({slug, list}: {slug: FlowSlug; list: 'exceptions' | 'holds'}) {
  const res = useFlow();
  const [sel, setSel] = useState<FlowException | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const rows = d[list];
  const label = list === 'holds' ? 'Order Hold' : 'Order Exception';
  const confirm = async () => {
    if (!sel) return;
    setBusy(true);
    try {
      await fulfilmentFlowRepository.resolve(list, sel.order);
      toast.success(`${label} routed`, `${sel.order} · ${sel.reviewer}`);
      setSel(null);
      res.retry();
    } finally {
      setBusy(false);
    }
  };
  return (
    <FlowPage slug={slug} section={slug === 'holds' ? 'Order Holds' : 'Order Exceptions'} sectionSub="Investigate blocked or delayed orders without editing source ERP transaction.">
      <FlowCard title="Exceptions by order">
        <RTable head={['Order', 'Exception', 'Risk', 'Assigned reviewer', 'Next step']}>
          {rows.map(e => (
            <tr key={e.order}>
              <RTd>{e.order}</RTd>
              <RTd>{e.exception}</RTd>
              <RTd>
                <Tag tone={RISK_TONE[e.risk]}>{e.risk}</Tag>
              </RTd>
              <RTd>{e.reviewer}</RTd>
              <RTd>
                {e.status === 'Resolved' ? (
                  <Tag tone="green">Resolved</Tag>
                ) : (
                  <SmallBtn onClick={() => setSel(e)}>{e.next}</SmallBtn>
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </FlowCard>
      <GuidedModal
        open={!!sel}
        title={label}
        busy={busy}
        onClose={() => setSel(null)}
        onConfirm={confirm}
        rows={
          sel
            ? [
                ['Reference', sel.reference],
                ['Warehouse', 'Mother WH – Eluru'],
                ['Scanned reference', 'Not scanned'],
              ]
            : []
        }
      />
    </FlowPage>
  );
}

export function SplitScreen() {
  const res = useFlow();
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <FlowPage slug="split" section="Split / Partial Orders" sectionSub="Eligible warehouse alternates fulfil lines that cannot be supplied from the primary node." sectionSmall>
      <FlowCard title="Split allocation preview">
        <RTable head={['Product', 'Qty', 'Assigned node', 'Status']}>
          {d.split.map(s => (
            <tr key={s.product}>
              <RTd>{s.product}</RTd>
              <RTd>{s.qty}</RTd>
              <RTd>{s.node}</RTd>
              <RTd>
                <Tag>{s.status}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </FlowCard>
    </FlowPage>
  );
}

export function ComplianceScreen() {
  const res = useFlow();
  const [local, setLocal] = useState<number[] | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const checks = local ?? d.checks;
  const toggle = (i: number) => {
    const next = checks.includes(i) ? checks.filter(x => x !== i) : [...checks, i];
    setLocal(next);
    void fulfilmentFlowRepository.setChecks(next);
    if (next.length === d.compliance.length) toast.success('Compliance checklist complete', 'Order is cleared for picking and dispatch.');
  };
  return (
    <FlowPage slug="compliance" section="Compliance & Payments" sectionSub="Prepaid only, prescriptions from FarmX platform, auto billing at confirmation where applicable." sectionSmall>
      <FlowCard title="Order compliance checklist">
        <ul className="space-y-1">
          {d.compliance.map((c, i) => {
            const on = checks.includes(i);
            return (
              <li key={c}>
                <label className="flex cursor-pointer items-center gap-3 py-1 text-[0.84rem]">
                  <input type="checkbox" checked={on} onChange={() => toggle(i)} className="peer sr-only" />
                  <span className={cn('grid size-4 place-items-center rounded border transition peer-focus-visible:ring-2 peer-focus-visible:ring-brand', on ? 'border-brand bg-brand text-white' : 'border-ink-3 bg-surface')}>{on ? <Check size={11} strokeWidth={3} /> : null}</span>
                  {c}
                </label>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 rounded-xl border border-[#ffe0c7] bg-[#fff8f2] px-3.5 py-4 text-[0.6rem] text-[#c2410c] dark:border-line dark:bg-muted">No credit or post-paid orders. No unnecessary manual invoice-generation step for SOR/purchase inventory when automatic billing applies.</p>
      </FlowCard>
    </FlowPage>
  );
}
