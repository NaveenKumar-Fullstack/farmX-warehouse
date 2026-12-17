import Link from 'next/link';
import {Chip} from '@/components/dashboard/DashKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {cn} from '@/lib/hooks';

/** What the card shows; null fields render "—". */
export interface ConsignmentCardData {
  id: string;
  summary: string;
  status: string;
  vehicle: string | null;
  ownership: string | null;
  carrier: string | null;
  expected: string | null;
  [k: string]: unknown;
}

/** "ACTIVE CONSIGNMENT · CN-2026-0087" card with the truck photo (Inbound dashboard, Shipment detail). */
export function ConsignmentCard({c, className, large, href = '/inbound/asn-review'}: {c: ConsignmentCardData; className?: string; large?: boolean; href?: string}) {
  const rows = [
    ['Vehicle', c.vehicle],
    ['Purchase / SOR', c.ownership],
    ['Carrier', c.carrier],
    ['Expected', c.expected],
  ];
  return (
    <section className={cn('rounded-[20px] border border-line bg-surface p-4 shadow-card', className)}>
      <p className="text-[0.74rem] font-semibold tracking-[0.1em] text-ink-2 uppercase">Active consignment</p>
      <h3 className={cn('mt-1 font-bold tracking-tight', large ? 'text-[1.45rem]' : 'text-[1.2rem]')}>{c.id}</h3>
      <p className="mt-0.5 text-[0.88rem] text-ink-2">{c.summary}</p>
      <AssetImage name="truckPhoto" sizes="380px" className="-scale-x-100 mt-3 aspect-[364/200] w-full rounded-xl object-cover" />
      <div className="mt-3 flex items-center justify-between gap-3 border-b border-line py-2.5">
        <span className="text-[0.9rem] text-ink-2">Vendor shipment</span>
        <Chip tone="green" className="!text-[0.78rem] tracking-wide">
          {c.status}
        </Chip>
      </div>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 border-b border-line py-3">
          <span className="text-[0.88rem] text-ink-2">{k}</span>
          <span className="text-[0.98rem] font-semibold">{v ?? '—'}</span>
        </div>
      ))}
      <Link href={href} className="mt-4 flex h-10 items-center justify-center rounded-lg border border-line text-[0.92rem] font-semibold hover:border-brand hover:text-brand">
        View ASN &amp; documents →
      </Link>
    </section>
  );
}
