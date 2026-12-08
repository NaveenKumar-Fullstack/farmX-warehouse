'use client';
import Link from 'next/link';
import {useState} from 'react';
import {AsnReviewModal} from '@/components/inbound/AsnReviewModal';
import {StatTile} from '@/components/inbound/InboundParts';
import {Dropdown, useClickAway} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, useResource} from '@/lib/hooks';
import {MOCK_DAY_OPTIONS, type DayId} from '@/mocks/dashboards.mock';
import {inboundRepository} from '@/repositories/inbound.repository';
import {useScope} from '@/store';

const card = 'rounded-[20px] bg-surface p-4 shadow-card sm:p-5';
const row = 'flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl bg-surface-2 px-3 py-2.5 text-[0.9rem]';
const softBtn = 'inline-flex h-9 items-center rounded-full bg-orange-soft px-3 text-[0.86rem] font-medium text-brand transition hover:brightness-95';

function SwitchWarehouse() {
  const {warehouse, setWarehouse} = useScope();
  const [open, setOpen] = useState(false);
  const ref = useClickAway<HTMLDivElement>(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} className="inline-flex h-11 items-center rounded-full border border-line px-5 text-[clamp(1rem,1.5vw,1.2rem)] transition hover:border-brand">
        Switch warehouse
      </button>
      {open ? (
        <ul role="listbox" className="rise absolute top-full left-0 z-30 mt-2 w-64 rounded-2xl border border-line bg-surface p-1.5 shadow-pop">
          {[{id: 'all', short: 'All warehouses'}, ...MOCK_WAREHOUSES].map(w => (
            <li key={w.id}>
              <button role="option" aria-selected={warehouse === w.id} onClick={() => (setWarehouse(w.id), setOpen(false))} className={cn('w-full rounded-xl px-3 py-2 text-left text-[0.88rem] hover:bg-muted', warehouse === w.id && 'bg-brand-soft font-semibold')}>
                {w.short}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Figma "02 · Inbound Receiving & GRN". */
export default function InboundPage() {
  const warehouse = useScope(s => s.warehouse);
  const [day, setDay] = useState<DayId>('today');
  const [review, setReview] = useState<string | null>(null);
  const res = useResource(() => inboundRepository.overview(warehouse, day), [warehouse, day]);
  const d = res.data;
  const node = MOCK_WAREHOUSES.find(w => w.id === warehouse);
  const title = warehouse === 'all' ? 'All warehouses' : node?.kind === 'mother' ? `Mother warehouse — ${node.location.split(' ')[0]}` : `${node?.name} — ${node?.location}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.8vw,2rem)] font-semibold tracking-tight">02 · Inbound Receiving &amp; GRN</h1>
          <p className="mt-1 text-[0.95rem] text-ink-2">Vendor-created ASN → gate verification → QC → documents → GRN</p>
        </div>
        <Dropdown value={day} options={MOCK_DAY_OPTIONS} onChange={setDay} ariaLabel="Day" align="right" className="!h-9 min-w-[150px] !rounded-full !border-transparent !bg-orange-soft !text-[0.86rem] !font-semibold !text-brand !shadow-none" />
      </div>

      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <section className={card}>
            <h2 className="text-[1.1rem] font-medium">{title}</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {d.shortcuts.map(s => (
                <Link key={s.label} href={s.href} className="inline-flex h-11 items-center rounded-full border border-line px-5 text-[clamp(1rem,1.5vw,1.2rem)] transition hover:border-brand hover:text-brand">
                  {s.label}
                </Link>
              ))}
              <SwitchWarehouse />
            </div>
          </section>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 xl:pr-[8%]">
            {d.kpis.map(k => (
              <StatTile key={k.id} label={k.label} value={String(k.value).padStart(2, '0')} hint={k.hint} upper={false} />
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2 xl:pr-[3%]">
            <section className={card}>
              <h2 className="text-[1.25rem] font-medium">Vendor ASN received</h2>
              <ul className="mt-4 space-y-2.5">
                {d.asns.map(a => (
                  <li key={a.id}>
                    <button onClick={() => setReview(a.id)} className={cn(row, 'w-full text-left transition hover:bg-muted')}>
                      <b className="font-semibold">
                        {a.id} / {a.vendor}
                      </b>
                      <span className="text-[0.84rem] text-ink-2">ETA {a.eta}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button onClick={() => setReview(d.asns[0]?.id ?? null)} className={cn(softBtn, 'mt-4 px-3.5')}>
                Review ASN
              </button>
            </section>

            <section className={card}>
              <h2 className="text-[1.25rem] font-medium">Verification checklist</h2>
              <ol className="mt-4 space-y-2.5">
                {d.checklist.map((c, i) => (
                  <li key={c.label} className={row}>
                    <b className="font-semibold">
                      {i + 1}. {c.label}
                    </b>
                    <span className="text-[0.84rem] text-ink-2">{c.tag}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section className={card}>
              <h2 className="text-[1.25rem] font-medium">Today’s receiving queue</h2>
              <ul className="mt-4 space-y-2.5">
                {d.queue.map(q => (
                  <li key={q.vendor}>
                    <Link href={q.href} className={cn(row, 'transition hover:bg-muted')}>
                      <b className="font-semibold">
                        {q.vendor} · {q.pallets} pallets
                      </b>
                      <span className="text-[0.84rem] text-ink-2">{q.status}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section className={cn(card, 'self-start')}>
              <h2 className="text-[1.25rem] font-medium">Next action</h2>
              <p className="mt-3 text-[0.92rem]">{d.nextAction}</p>
              <Link href="/gate/entry" className={cn(softBtn, 'mt-4')}>
                Open gate receiving
              </Link>
            </section>
          </div>
        </div>
      )}
      <AsnReviewModal id={review} onClose={() => setReview(null)} />
    </div>
  );
}
