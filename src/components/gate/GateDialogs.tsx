'use client';
import {ArrowRight, Check, Eye, FileCheck2, FileText, MapPin, Package, Pencil, ShieldAlert, Trash2, Truck, User, X} from 'lucide-react';
import {Button} from '@/components/ui/primitives';
import {Modal, Portal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import type {GateShipment} from '@/types';
import {GateStatusChip} from './GateParts';

export const shortTime = (s: GateShipment) => {
  const d = new Date(`${s.date}T${s.time}`);
  return {
    date: d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'}),
    time: d.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}).toUpperCase(),
  };
};
const plate = (v: string) => v.trim().replace(/\s+/g, '-');

/** "Gate-In Successful!" (Figma). Shown when a vehicle clears gate checks. */
export function GateInModal({shipment, onClose, onToScale, busy}: {shipment: GateShipment | null; onClose: () => void; onToScale: () => void; busy?: boolean}) {
  const now = new Date();
  const when = `${now.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}).toUpperCase()}, ${now.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'})}`;
  return (
    <Modal open={!!shipment} onClose={onClose} label="Gate-in confirmation" className="max-w-[400px]">
      {shipment ? (
        <>
          <div className="bg-blue-soft px-5 py-4">
            <p className="text-[1.25rem] font-semibold tracking-tight">Gate-In Confirmation</p>
          </div>
          <div className="relative overflow-hidden px-6 pt-8 pb-6 text-center">
            <div aria-hidden className="pointer-events-none absolute -top-10 -right-10 size-48 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--green)_30%,transparent),transparent_70%)]" />
            <span className="pop-in relative mx-auto grid size-16 place-items-center rounded-full bg-[#5eeaa8] shadow-[0_10px_30px_-8px_#10b981]">
              <span className="grid size-9 place-items-center rounded-full bg-[#0b2a1d] text-[#5eeaa8]">
                <Check size={20} strokeWidth={3.2} />
              </span>
            </span>
            <p className="relative mt-6 text-[1.45rem] font-semibold tracking-tight">Gate-In Successful!</p>
            <p className="relative mt-1.5 text-[0.95rem] text-ink-2">Vehicle successfully cleared compliance checkpoints and access boom barrier raised.</p>
            <dl className="relative mt-6 space-y-3 rounded-2xl bg-surface-2 p-4 text-left text-[0.9rem]">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-2">Vehicle No. :</dt>
                <dd className="font-mono text-[1.1rem] font-bold tracking-wider text-green">{plate(shipment.vehicle)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-2">Driver :</dt>
                <dd className="font-semibold">{shipment.driver}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-2">Time & Date :</dt>
                <dd className="font-medium">{when}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-ink-2">Destination Bay :</dt>
                <dd className="rounded-md bg-blue-soft px-2 py-0.5 font-mono text-[0.76rem] font-semibold">{shipment.bay}</dd>
              </div>
            </dl>
            <div className="relative mt-6 grid grid-cols-[1fr_1.15fr] gap-3">
              <button onClick={onClose} className="h-11 rounded-xl bg-blue-soft font-semibold hover:brightness-95">
                Cancel
              </button>
              <Button size="lg" onClick={onToScale} loading={busy} className="h-11">
                OK / To Scale <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </Modal>
  );
}

/** Read-only shipment detail with the next workflow action. */
export function ShipmentDrawer({s, onClose, onEdit, onGateIn, onWeigh, onPreview, onVerify, onBlock, busy}: {s: GateShipment | null; onClose: () => void; onEdit: () => void; onGateIn: () => void; onWeigh: () => void; onPreview?: (doc: GateShipment['docs'][number]) => void; onVerify?: () => void; onBlock?: () => void; busy?: boolean}) {
  if (!s) return null;
  const t = shortTime(s);
  const flowActions = !!onVerify && !!onBlock && (s.status === 'Arrived' || s.status === 'In Progress');
  const kg = s.items.reduce((a, i) => a + i.qty * i.unitKg, 0);
  const rows: [React.ReactNode, string, string][] = [
    [<User key="u" size={16} />, 'Driver', `${s.driver} · +91 ${s.phone}`],
    [<Truck key="t" size={16} />, 'Vehicle', `${s.vehicle} · ${s.transport}`],
    [<MapPin key="m" size={16} />, 'Source', s.source],
    [<Package key="p" size={16} />, 'Bay / Purpose', `${s.bay} · ${s.purpose}`],
  ];
  return (
    <Portal>
<div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Shipment ${s.id}`}>
      <button aria-label="Close" className="fade-in absolute inset-0 bg-black/40" onClick={onClose} />
      <aside className="rise absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-pop">
        <div className="flex items-start gap-3 border-b border-line p-5">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[0.8rem] text-ink-3">
              {s.po} · {s.ref}
            </p>
            <p className="text-[1.25rem] font-bold tracking-tight">{s.id}</p>
            <div className="mt-2">
              <GateStatusChip status={s.status} />
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-muted">
            <X size={18} />
          </button>
        </div>
        <div className="thin-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {s.blockReason && s.status === 'Blocked' ? (
            <p className="flex gap-2 rounded-xl bg-red-soft p-3 text-[0.88rem] font-medium text-red">
              <ShieldAlert size={18} className="shrink-0" /> {s.blockReason}
            </p>
          ) : null}
          <div>
            <p className="text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Recipient</p>
            <p className="font-semibold">{s.recipient}</p>
            <p className="text-[0.84rem] text-ink-2">
              Farm ID {s.farmId} · ETA {t.date}, {t.time}
            </p>
          </div>
          <ul className="space-y-3">
            {rows.map(([icon, k, v]) => (
              <li key={k} className="flex gap-3 text-[0.9rem]">
                <span className="mt-0.5 text-ink-3">{icon}</span>
                <span>
                  <span className="block text-[0.76rem] text-ink-3">{k}</span>
                  {v}
                </span>
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Items · {(kg / 1000).toFixed(2)} MT</p>
            <ul className="divide-y divide-line rounded-xl border border-line">
              {s.items.map(i => (
                <li key={i.sku} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[0.88rem]">
                  <span>
                    <b>{i.name}</b> <span className="font-mono text-[0.76rem] text-ink-3">{i.sku}</span>
                  </span>
                  <span className="font-semibold">
                    {fmt(i.qty)} <span className="font-normal text-ink-3">{i.pack}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Documents · {s.docs.length}</p>
            <ul className="space-y-1.5">
              {s.docs.map(d => (
                <li key={d.id} className="flex items-center gap-2 text-[0.86rem]">
                  <FileText size={15} className="text-brand" /> <span className="truncate font-mono text-[0.8rem]">{d.name}</span>
                  <Check size={15} className="ml-auto shrink-0 text-green" />
                  {onPreview ? (
                    <button onClick={() => onPreview(d)} aria-label={`Preview ${d.name}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-ink">
                      <Eye size={15} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {flowActions ? (
          <div className="flex gap-3 border-t border-line px-5 pt-4">
            <Button variant="outline" className="flex-1 text-red" onClick={onBlock}>
              <ShieldAlert size={15} /> Block entry
            </Button>
            <Button variant="outline" className="flex-1" onClick={onVerify}>
              <FileCheck2 size={15} /> Approve documents
            </Button>
          </div>
        ) : null}
        <div className={cn('flex gap-3 p-5', flowActions ? 'pt-3' : 'border-t border-line')}>
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Pencil size={15} /> Edit
          </Button>
          {s.status === 'Expected' || s.status === 'Arrived' ? (
            <Button className="flex-1" onClick={onGateIn} loading={busy}>
              Gate In <ArrowRight size={16} />
            </Button>
          ) : s.status === 'In Progress' ? (
            <Button className="flex-1" onClick={onWeigh}>
              Go to scale <ArrowRight size={16} />
            </Button>
          ) : s.status === 'Blocked' ? (
            <Button className="flex-1" onClick={onEdit}>
              Fix documents
            </Button>
          ) : null}
        </div>
      </aside>
    </div>
</Portal>
  );
}

export function ConfirmDialog({open, title, body, confirm = 'Delete', onCancel, onConfirm, busy}: {open: boolean; title: string; body: string; confirm?: string; onCancel: () => void; onConfirm: () => void; busy?: boolean}) {
  return (
    <Modal open={open} onClose={onCancel} label={title} className="max-w-sm">
      <div className="p-6 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-soft text-red">
          <Trash2 size={22} />
        </span>
        <p className="mt-4 text-[1.1rem] font-semibold">{title}</p>
        <p className="mt-1 text-[0.9rem] text-ink-2">{body}</p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={busy} className={cn(busy && 'opacity-80')}>
            {confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
