'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {BellRing, PauseCircle, Truck} from 'lucide-react';
import {Chip} from '@/components/dashboard/DashKit';
import {DashHero, HeroFilters} from '@/components/dashboard/Hero';
import {FormModal, InboundTabs} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {ExpectedRow} from '@/mocks/gateflow.mock';
import {gateflowRepository} from '@/repositories/gateflow.repository';
import {toast} from '@/store';

type Dialog = {kind: 'verified' | 'reminder' | 'hold'; row: ExpectedRow} | null;

/** Figma "Expected Shipments" with the ASN verified / reminder / hold dialogs. */
export default function ExpectedShipmentsPage() {
  const router = useRouter();
  const res = useResource(gateflowRepository.expected);
  const [tab, setTab] = useState<'expected' | 'yet'>('expected');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [held, setHeld] = useState<string[]>([]);

  const hero = (
    <DashHero title="Expected Shipments" subtitle="Vendor-created shipments due at the warehouse, from ASN to gate arrival." badge={false} art={<AssetImage name="truck" priority sizes="360px" className="hidden h-auto w-full max-w-[360px] justify-self-end md:block" />}>
      <HeroFilters compact />
    </DashHero>
  );
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <div className="space-y-5">{hero}<PageSkeleton /></div>;

  const rows = d.rows.filter(r => (tab === 'expected' ? !r.received : r.state !== 'Received'));
  const shown = tab === 'expected' ? rows : rows.filter(r => r.state === 'In transit' || r.state === 'Overdue' || r.state === 'Docs pending');
  const first = d.rows[0];
  const act = (r: ExpectedRow) => {
    if (r.action === 'Gate') setDialog({kind: 'verified', row: r});
    else if (r.action === 'Review') router.push('/inbound/asn-review');
    else router.push('/inbound/shipments/CN-2026-0087');
  };

  return (
    <div className="space-y-5">
      {hero}
      <InboundTabs />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {d.kpis.map(k => (
          <div key={k.label} className="rise rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.95rem] font-semibold text-ink-2">{k.label}</p>
            <p className="mt-2 flex items-baseline gap-3">
              <span className="text-[1.8rem] leading-none font-bold">{k.value}</span>
              <span className="text-[0.9rem] text-ink-2">{k.hint}</span>
            </p>
          </div>
        ))}
      </div>

      <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.3rem] font-semibold">Vendor shipments</h2>
          <div role="tablist" aria-label="Shipment list" className="grid grid-cols-2 rounded-xl bg-surface-2 p-1">
            {(
              [
                ['expected', 'Expected shipments'],
                ['yet', 'Yet to receive'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn('h-10 rounded-lg px-5 text-[0.92rem] font-semibold', tab === id ? 'bg-[linear-gradient(180deg,#e2451a,#b8320d)] text-white' : 'text-ink-2 hover:text-ink')}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="thin-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.9rem] font-semibold">
                {['ASN', 'PO', 'Vendor', 'ETA', 'Quantity', 'Document State', 'Action'].map(h => (
                  <th key={h} className={cn('px-3 py-3', h === 'Document State' || h === 'Action' ? 'text-center' : '')}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map(r => {
                const isHeld = held.includes(r.asn);
                return (
                  <tr key={r.asn} className="border-b border-line text-[0.92rem] text-ink-2 last:border-0">
                    <td className="px-3 py-3.5 font-medium text-ink">{r.asn}</td>
                    <td className="px-3 py-3.5">{r.po}</td>
                    <td className="px-3 py-3.5">{r.vendor}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap">{r.eta}</td>
                    <td className="px-3 py-3.5 whitespace-nowrap">{r.qty}</td>
                    <td className="px-3 py-3.5 text-center">
                      <Chip tone={isHeld ? 'red' : r.tone} className="min-w-[120px] justify-center !rounded-xl !py-2">
                        {isHeld ? 'On hold' : r.state}
                      </Chip>
                    </td>
                    <td className="px-3 py-3.5 text-center">
                      <button onClick={() => act(r)} className="h-8 min-w-[72px] rounded-md bg-[linear-gradient(180deg,#e2451a,#b8320d)] px-3 text-[0.86rem] font-semibold text-white hover:brightness-110">
                        {r.action}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface px-4 py-3 shadow-card">
        <p className="flex-1 text-[0.92rem] font-semibold text-ink-2">Related actions</p>
        <button onClick={() => setDialog({kind: 'reminder', row: first})} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand hover:text-brand">
          <BellRing size={15} /> Send ASN reminder
        </button>
        <button onClick={() => setDialog({kind: 'hold', row: first})} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-[0.9rem] font-semibold hover:border-brand hover:text-brand">
          <PauseCircle size={15} /> Place shipment on hold
        </button>
        <button onClick={() => setDialog({kind: 'verified', row: d.rows[1]})} className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 text-[0.9rem] font-semibold text-white hover:brightness-105">
          <Truck size={15} /> Record arrival
        </button>
      </section>

      <FormModal
        open={dialog?.kind === 'verified'}
        onClose={() => setDialog(null)}
        title="ASN verified"
        desc="Verified vendor shipment is ready for vehicle arrival processing."
        fields={[
          {label: 'Shipment', value: 'SHP-2026-101'},
          {label: 'Vendor', value: 'ABC Feeds Ltd.'},
          {label: 'PO', value: 'PO-4578'},
          {label: 'Status', value: 'Verified ASN · Awaiting gate entry'},
        ]}
        primary="Record arrival"
        onPrimary={() => {
          setDialog(null);
          toast.success('Arrival started', 'Capture the vehicle details at the gate.');
          router.push('/gate/entry');
        }}
      />
      <FormModal
        open={dialog?.kind === 'reminder'}
        onClose={() => setDialog(null)}
        title="Send ASN reminder"
        desc="Notify the vendor of a pending ASN or overdue shipment."
        fields={[
          {label: 'Purchase order', value: 'PO-4578'},
          {label: 'Vendor', value: 'ABC Feeds Ltd.'},
          {label: 'Reminder channel', value: 'Vendor portal / email', required: true, edit: ['Vendor portal / email', 'Vendor portal', 'Email', 'SMS']},
          {label: 'Message', value: 'Submit ASN and required documents before dispatch.', edit: true},
        ]}
        primary="Send reminder"
        onPrimary={v => {
          setDialog(null);
          toast.success('Reminder queued', `ABC Feeds Ltd. via ${v[2]} (prototype — not sent)`);
        }}
      />
      <FormModal
        open={dialog?.kind === 'hold'}
        onClose={() => setDialog(null)}
        title="Place shipment on hold"
        desc="Block ASN verification until required corrections are received."
        fields={[
          {label: 'ASN', value: 'ASN-261126-041'},
          {label: 'Vendor', value: 'ABC Feeds Ltd.'},
          {label: 'Hold reason', value: 'Mandatory LR copy missing', required: true, edit: true},
          {label: 'Reviewer notes', value: 'Await vendor upload; gate entry remains blocked.', edit: true},
        ]}
        primary="Confirm hold"
        onPrimary={v => {
          const asn = dialog?.row.asn ?? first.asn;
          setDialog(null);
          setHeld(h => [...new Set([...h, asn])]);
          toast.success('Shipment on hold', `${asn}: ${v[2]}`);
        }}
      />
    </div>
  );
}
