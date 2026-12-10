'use client';
import {useRouter} from 'next/navigation';
import {useState, type ReactNode} from 'react';
import {ArrowLeftRight, Bell, Box, Check, FileText, List, MapPin, Package, Phone, Printer, ShieldCheck, Tag, User} from 'lucide-react';
import {PackStepper, PCard, PCheck, PickHeader, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickpackPackingRepository as repo, type HandoverData} from '@/repositories/pickpack-packing.repository';

export default function ReadyForDispatchPage() {
  const {status, data, error, retry} = useResource(repo.handover);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Handover data={data} />;
}

function Handover({data}: {data: HandoverData}) {
  const router = useRouter();
  const {info} = data;
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const allSel = sel.length === data.products.length;

  const send = async () => {
    setBusy(true);
    try {
      await repo.sendToDispatch(info.order);
      toast.success('Sent to dispatch', `${info.order} handed over to ${info.dispatcher} at ${info.bay}.`);
      router.push('/dispatch');
    } catch (e) {
      toast.error('Could not send to dispatch', (e as Error).message);
      setBusy(false);
    }
  };
  const printDoc = (title: string) => {
    toast.info(`Printing ${title}`, `${info.order} sent to the printer.`);
    window.print();
  };

  return (
    <div className="space-y-5">
      <PickHeader crumb="Ready for Dispatch" title="Packed Order Handover / Ready for Dispatch" subtitle="Complete packing, verify handover items, print documents and send the order to dispatch." noToday />
      <PackStepper step={3} />

      <section className="rounded-[20px] border border-green/30 bg-green-soft/60 p-5 shadow-card">
        <div className="flex items-start gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-green text-white">
            <Check size={20} strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[1.02rem] font-bold">Packing Completed &amp; Ready for Dispatch</h2>
            <p className="mt-0.5 text-[0.84rem] text-ink-2">
              Order <b className="text-ink">{info.order}</b> has been packed, sealed and handed over for dispatch. All verifications are complete.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 rounded-lg border border-green/40 bg-surface/70 px-3 py-1.5 text-[0.82rem] font-semibold text-[#128a5c]">
            <ArrowLeftRight size={14} /> {data.dispatched ? 'Sent to Dispatch' : 'Handover Confirmed'}
          </span>
          <span className="text-[0.82rem] text-ink-2">Completed at {info.completedAt}</span>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <PCard title="Packed Order" action={<PTag tone="green">Ready for Dispatch</PTag>}>
          <div className="rounded-2xl border border-line bg-muted/40 p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl border border-brand/30 bg-orange-soft text-brand">
                <Box size={18} />
              </span>
              <div>
                <p className="text-[1.05rem] font-bold">{info.order}</p>
                <p className="text-[0.8rem] text-ink-2">{info.orderKind}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[0.8rem]">
              <Meta k="Order Date" v={info.orderDate} />
              <Meta k="Priority" v={<PTag tone="amber">{info.priority}</PTag>} />
              <Meta k="Required Dispatch" v={info.requiredDispatch} />
            </div>
          </div>

          <h3 className="mt-5 mb-3 text-[0.95rem] font-bold">Products &amp; Packing Summary</h3>
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[480px] text-left text-[0.8rem]">
              <thead className="bg-muted/40 text-[0.76rem] text-ink-2">
                <tr>
                  <th className="w-12 py-3 pl-4">
                    <PCheck checked={allSel} onChange={v => setSel(v ? data.products.map(p => p.sku) : [])} />
                  </th>
                  <th className="px-2 font-semibold">SKU / Product</th>
                  <th className="px-2 font-semibold">Qty</th>
                  <th className="px-2 font-semibold">Pack Type</th>
                  <th className="px-4 text-right font-semibold">Packed In</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.products.map(p => (
                  <tr key={p.sku} className={cn(sel.includes(p.sku) && 'bg-orange-soft/40')}>
                    <td className="py-3 pl-4">
                      <PCheck checked={sel.includes(p.sku)} onChange={v => setSel(s => (v ? [...s, p.sku] : s.filter(x => x !== p.sku)))} />
                    </td>
                    <td className="px-2">
                      {p.sku} · {p.name}
                    </td>
                    <td className="px-2">{p.qty}</td>
                    <td className="px-2">
                      <PTag tone="orange">{p.type}</PTag>
                    </td>
                    <td className="px-4 text-right">{p.packedIn}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sel.length ? (
            <p className="mt-2 text-[0.78rem] text-ink-2">
              {sel.length} of {data.products.length} products verified for handover
            </p>
          ) : null}

          <div className="mt-4 grid overflow-hidden rounded-2xl border border-line sm:grid-cols-3">
            <Stat icon={<Package size={16} />} k="Totes" v={info.totes} />
            <Stat icon={<Box size={16} />} k="Cartons" v={info.cartons} className="sm:border-l" />
            <Stat icon={<ShieldCheck size={16} />} k="Seals Applied" v={info.seals} tag className="sm:border-l" />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl border border-line p-4">
            <IconBox>
              <MapPin size={16} />
            </IconBox>
            <div className="min-w-0 flex-1 text-[0.82rem]">
              <p className="text-[0.74rem] text-ink-3">Pickup Bay / Staging Area</p>
              <p className="font-semibold">
                {info.bay} <span className="font-normal text-ink-2">{info.bayNote}</span>
              </p>
            </div>
            <Meta k="Staging ID" v={info.stagingId} />
            <Meta k="Zone" v={info.zone} />
          </div>

          <div className="mt-4 rounded-2xl border border-line p-4">
            <div className="flex items-center gap-4">
              <IconBox>
                <User size={16} />
              </IconBox>
              <div className="text-[0.82rem]">
                <p className="text-[0.74rem] text-ink-3">Assigned Dispatcher</p>
                <p className="font-semibold">{info.dispatcher}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-5 text-[0.82rem]">
              <Meta k="Dispatcher ID" v={info.dispatcherId} />
              <a href={`tel:${info.phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 hover:text-brand">
                <Phone size={13} className="text-ink-3" /> {info.phone}
              </a>
              <button type="button" onClick={() => toast.success(`${info.dispatcher} notified`, `${info.order} is ready at ${info.bay}.`)} className={pbtn('outline-orange', 'h-8 rounded-lg px-3 text-[0.8rem]')}>
                <Bell size={13} /> Notify
              </button>
            </div>
          </div>
        </PCard>

        <div className="space-y-5">
          <PCard
            title={<span className="inline-block max-w-[7rem] leading-tight">Handover Checklist</span>}
            action={
              <PTag tone="green" check>
                {data.checklist.length} / {data.checklist.length} Completed
              </PTag>
            }>
            <ul className="space-y-3 text-[0.84rem]">
              {data.checklist.map(c => (
                <li key={c} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-green text-white">
                    <Check size={10} strokeWidth={3.5} />
                  </span>
                  {c}
                </li>
              ))}
            </ul>
          </PCard>

          <PCard title={<span className="inline-block max-w-[12rem] leading-tight">Print-Ready Dispatch Documents</span>}>
            <div className="space-y-3">
              {data.docs.map(d => (
                <div key={d.key} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <IconBox>{d.key === 'labels' ? <Tag size={15} /> : d.key === 'manifest' ? <FileText size={15} /> : <List size={15} />}</IconBox>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.84rem] font-bold">{d.title}</p>
                    <p className="text-[0.74rem] text-ink-2">{d.sub}</p>
                  </div>
                  <button type="button" onClick={() => printDoc(d.title)} className={pbtn('outline-orange', 'h-8 rounded-lg px-3 text-[0.8rem]')}>
                    <Printer size={13} /> Print
                  </button>
                </div>
              ))}
            </div>
          </PCard>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:max-w-[calc(58.3%)]">
        <button type="button" onClick={send} disabled={busy} className={pbtn('orange', 'h-12 text-[0.95rem]')}>
          <ArrowLeftRight size={16} /> {busy ? 'Sending…' : 'Send to Dispatch →'}
        </button>
        <button type="button" onClick={() => printDoc('dispatch documents')} className={pbtn('white', 'h-12 text-[0.95rem]')}>
          <Printer size={16} /> Print Dispatch Docs
        </button>
      </div>
    </div>
  );
}

const IconBox = ({children}: {children: ReactNode}) => <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand/25 bg-orange-soft text-brand">{children}</span>;

const Meta = ({k, v}: {k: string; v: ReactNode}) => (
  <div>
    <p className="text-[0.74rem] text-ink-3">{k}</p>
    <div className="mt-0.5 font-semibold">{v}</div>
  </div>
);

function Stat({icon, k, v, tag, className}: {icon: ReactNode; k: string; v: number; tag?: boolean; className?: string}) {
  return (
    <div className={cn('flex items-center gap-3 border-line bg-muted/30 p-3.5', className)}>
      <IconBox>{icon}</IconBox>
      <div>
        <p className="text-[0.74rem] text-ink-2">{k}</p>
        <p className="flex items-center gap-2 text-[1.15rem] leading-tight font-bold">
          {v}
          {tag ? <PTag tone="green">Verified</PTag> : null}
        </p>
      </div>
    </div>
  );
}
