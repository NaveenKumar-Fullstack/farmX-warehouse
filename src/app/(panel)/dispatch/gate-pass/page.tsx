'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Box, Check, Clock, Download, FileText, LogOut, Paperclip, Printer, ShieldCheck, Truck, User} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {DocButton, dt, kg, Notice, num, refusal, TRIP_TONE, TripPicker, words} from '@/components/dispatch/exec/ExecKit';
import {ReasonDialog, SearchBox} from '@/components/fulfilment/FlowScreens';
import {PBtn, PTag, pbtn} from '@/components/pickpack/PickKit';
import {QrImg} from '@/components/qr/QrParts';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchDocsRepository} from '@/repositories/dispatch-docs.repository';
import {dispatchExecRepository as repo, type TripDetail, type TripWeighbridge} from '@/repositories/dispatch-exec.repository';
import {gateEntriesRepository, type EntryView, type GatePass} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

export default function GatePassPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Screen />
    </Suspense>
  );
}

function Screen() {
  const id = useSearchParams().get('trip');
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.13 Outward Gate Pass'}]}
        icon={
          <span className="grid size-7 place-items-center rounded-lg bg-orange-soft">
            <FileText size={16} fill="currentColor" />
          </span>
        }
        title="Outward Gate Pass"
        subtitle="Issue the outward gate pass for a departed trip and let the truck out."
        right={id ? <PBtn href={DR.gatePass}>Change trip</PBtn> : undefined}
      />
      {id ? <TripPass key={id} id={id} /> : <TripPicker href={t => `${DR.gatePass}?trip=${t}`} start="DEPARTED" sub="Open a departed trip to issue its gate pass." />}
    </div>
  );
}

function TripPass({id}: {id: string}) {
  const trip = useLoad(sig => repo.trip(id, sig), [id]);
  if (trip.status === 'error' && !trip.data) return <ApiErrorState error={trip.error} onRetry={trip.retry} />;
  if (!trip.data) return <PageSkeleton />;
  return <Loaded trip={trip.data} />;
}

function Loaded({trip}: {trip: TripDetail}) {
  const can = useCan();
  const seeGate = can('gate.view');
  const mayGate = can('gate.operate');
  const mayLink = can('logistics.dispatch_assign');
  const [n, setN] = useState(0);
  const refresh = () => setN(x => x + 1);
  const w = useWrite();
  const [issue, setIssue] = useState(false);

  const link = useLoad(sig => repo.weighbridge(trip.id, sig), [trip.id, n]);
  const scan = useLoad(sig => repo.scanOut(trip.id, sig), [trip.id]);
  const entryId = link.data?.gateEntry?.id ?? null;
  const entry = useLoad(async sig => (entryId && seeGate ? gateEntriesRepository.entry(entryId, {signal: sig}) : null), [entryId, seeGate, n]);
  const passes = useLoad(async sig => (entryId && seeGate ? gateEntriesRepository.passes(entryId, {signal: sig}) : null), [entryId, seeGate, n]);

  const outward = passes.data?.items.filter(p => p.type === 'OUTWARD') ?? [];
  const pass = outward.find(p => p.status === 'ISSUED') ?? outward.find(p => p.status === 'USED') ?? null;
  const left = trip.status === 'DEPARTED' || trip.status === 'COMPLETED';
  const exited = !!link.data?.gateEntry?.exitedAt;
  const boxes = scan.data?.total ?? trip.packages;

  const letOut = async () => {
    if (!entryId) return;
    const r = await w.run(k => gateEntriesRepository.exit(entryId, k), {success: 'The truck has left the gate', reload: refresh, onError: refusal('Could not let the truck out', refresh)});
    if (r) refresh();
  };

  const checks: {label: string; ok: boolean}[] = [
    {label: 'Trip has departed', ok: left},
    {label: 'Truck is linked to a gate entry', ok: !!link.data?.gateEntry},
    {label: 'Load is handed over to the driver', ok: !!scan.data?.ready || left},
    {label: 'Outward gate pass issued', ok: !!pass},
    {label: 'Truck left the gate', ok: exited},
  ];

  return (
    <>
      {!left ? (
        <Notice>
          The outward pass can be issued only after the trip departs.{' '}
          <Link href={`${DR.scanOut}?trip=${trip.id}`} className="font-semibold text-brand hover:underline">
            Finish scan-out
          </Link>
        </Notice>
      ) : null}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Gate pass document */}
        <section className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
            <Box size={17} className="text-ink-2" />
            <h2 className="text-[1rem] font-semibold">Gate Pass (Outward)</h2>
            {pass ? <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.8rem] font-bold text-brand">{pass.passNo}</span> : null}
            <span className="flex-1" />
            <PTag tone={TRIP_TONE[trip.status] ?? 'grey'}>{trip.status === 'DEPARTED' ? 'Trip departed' : `Trip ${words(trip.status).toLowerCase()}`}</PTag>
          </div>

          <div className="mt-5 flex items-start gap-4">
            <div className="min-w-0 flex-1">
              <h3 className="flex items-center gap-2.5 text-[1.25rem] font-bold">
                <Truck size={22} className="shrink-0 text-brand" fill="currentColor" /> Outward Gate Pass
              </h3>
              <p className="mt-0.5 text-[0.84rem] break-words text-ink-2">{trip.from ? `Dispatch from ${trip.from}` : 'Dispatch of customer shipments'}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">
                <Box size={17} />
              </span>
              <div className="leading-tight">
                <p className="text-[0.92rem] font-bold">FarmX</p>
                <p className="text-[0.6rem] font-semibold tracking-[0.12em] text-ink-3">WAREHOUSE</p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-muted/30 px-4 py-4 md:grid-cols-4">
            <Meta k="Gate pass no." v={pass?.passNo ?? '—'} />
            <Meta k="Trip" v={trip.tripNo} />
            <Meta k="Issued" v={<span className="text-[0.86rem]">{dt(pass?.issuedAt)}</span>} />
            <div className="min-w-0">
              <p className="text-[0.74rem] text-ink-2">Status</p>
              <span className={cn('mt-1.5 inline-flex items-center gap-1 rounded-lg border px-3 py-1 text-[0.76rem] font-semibold', pass ? 'border-green/40 bg-green-soft text-[#128a5c]' : 'border-brand/40 bg-orange-soft text-brand')}>
                {pass ? <Check size={11} strokeWidth={3} /> : <Clock size={11} />} {exited ? 'Truck left' : pass ? pass.display.chip || words(pass.status) : 'Not issued'}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-brand/20 p-3 text-center">
              {pass?.qrToken ? (
                <>
                  <QrImg value={pass.qrToken} className="size-[112px] bg-white" />
                  <p className="mt-2 text-[0.72rem] leading-tight text-ink-2">Scan at the gate to let the truck out</p>
                </>
              ) : (
                <p className="py-6 text-[0.78rem] text-ink-3">{pass ? 'The QR code is no longer valid' : 'The QR code appears when the pass is issued'}</p>
              )}
            </div>
            <InfoCard icon={<Truck size={15} fill="currentColor" />} title="Vehicle Details">
              <Row k="Vehicle no." v={trip.vehicle?.regNo ?? '—'} />
              <Row k="Type" v={entry.data?.vehicleTypeLabel ?? words(trip.vehicle?.vehicleClass)} />
              <Row k="Capacity" v={kg(trip.vehicle?.capacityKg)} />
              <Row k="Transporter" v={entry.data?.transporterName ?? trip.carrier?.name ?? '—'} />
            </InfoCard>
            <InfoCard icon={<User size={15} />} title="Driver Details">
              <Row k="Name" v={entry.data?.driver.name ?? trip.driver?.name ?? '—'} />
              <Row
                k="Mobile"
                v={
                  entry.data?.driver.mobile ? (
                    <a href={`tel:${entry.data.driver.mobile}`} className="hover:text-brand">
                      {entry.data.driver.mobile}
                    </a>
                  ) : (
                    '—'
                  )
                }
              />
              <Row k="Licence no." v={entry.data?.driver.licenceNo ?? '—'} />
              <Row k="Gate entry" v={link.data?.gateEntry?.entryNo ?? '—'} />
            </InfoCard>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Box size={16} className="text-brand" />
            <h3 className="min-w-0 flex-1 text-[0.95rem] font-bold">Loaded Shipments</h3>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.78rem] font-semibold text-brand">{num(trip.shipments.length)} shipments</span>
          </div>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-line">
            <table className="w-full min-w-[600px] text-left text-[0.84rem]">
              <thead className="bg-muted/50 text-[0.7rem] tracking-wider text-ink-2 uppercase">
                <tr>
                  <th className="px-3 py-3 font-semibold">Shipment</th>
                  <th className="px-3 py-3 font-semibold">Customer</th>
                  <th className="px-3 py-3 font-semibold">Destination</th>
                  <th className="px-3 py-3 text-right font-semibold">Boxes</th>
                  <th className="px-3 py-3 text-right font-semibold">Weight</th>
                </tr>
              </thead>
              <tbody>
                {trip.shipments.map(s => (
                  <tr key={s.shipmentId} className="border-t border-line">
                    <td className="px-3 py-3.5 font-bold whitespace-nowrap">{s.shipment?.shipmentNo ?? '—'}</td>
                    <td className="max-w-[170px] truncate px-3 py-3.5" title={s.shipment?.customer.farmName ?? s.shipment?.customer.name ?? undefined}>
                      {s.shipment?.customer.farmName ?? s.shipment?.customer.name ?? '—'}
                    </td>
                    <td className="max-w-[170px] truncate px-3 py-3.5 text-ink-2">{[s.shipment?.destination.district, s.shipment?.destination.pinCode].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="px-3 py-3.5 text-right font-semibold">{num(scan.data?.shipments.find(x => x.shipmentId === s.shipmentId)?.total)}</td>
                    <td className="px-3 py-3.5 text-right font-semibold whitespace-nowrap">{kg(s.loadedKg ?? s.plannedKg ?? s.shipment?.weightKg)}</td>
                  </tr>
                ))}
                {trip.shipments.length ? (
                  <tr className="border-t border-line bg-muted/40 font-bold">
                    <td colSpan={3} className="px-3 py-3 text-right">
                      Total loaded
                    </td>
                    <td className="bg-orange-soft px-3 py-3 text-right text-brand">{num(boxes)}</td>
                    <td className="bg-orange-soft px-3 py-3 text-right whitespace-nowrap text-brand">{kg(trip.netKg ?? trip.plannedKg)}</td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-ink-3">
                      No shipments on this trip.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-line p-4">
              <p className="flex items-center gap-2 text-[0.86rem] font-bold">
                <ShieldCheck size={15} className="text-brand" /> Seal &amp; Weight
              </p>
              <div className="mt-3 space-y-2">
                <Row k="Truck seal" v={entry.data?.seal.no ?? '—'} />
                <Row k="Gross / tare" v={link.data ? `${kg(link.data.grossKg)} / ${kg(link.data.tareKg)}` : '—'} />
                <Row k="Net weight" v={kg(link.data?.netKg)} />
              </div>
            </div>
            <div className="min-w-0 rounded-2xl border border-line p-4">
              <p className="flex items-center gap-2 text-[0.86rem] font-bold">
                <FileText size={15} className="text-brand" /> Trip Note
              </p>
              <p className="mt-2 text-[0.82rem] leading-relaxed break-words text-ink-2">{trip.note || '—'}</p>
            </div>
          </div>
        </section>

        {/* Right column */}
        <div className="min-w-0 space-y-5">
          <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-[1rem] font-bold">
              <ShieldCheck size={16} className="text-brand" /> Gate Verification
            </h2>
            <ul className="mt-3 space-y-2.5">
              {checks.map(c => (
                <li key={c.label} className="flex items-center gap-2.5 text-[0.84rem]">
                  <span className={cn('grid size-4 shrink-0 place-items-center rounded-full border', c.ok ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{c.ok ? <Check size={10} strokeWidth={3.5} /> : null}</span>
                  <span className={c.ok ? 'text-ink' : 'text-ink-2'}>{c.label}</span>
                </li>
              ))}
            </ul>
            <GateActions link={link} entry={entry.data ?? null} seeGate={seeGate} trip={trip} mayLink={mayLink} refresh={refresh} />
            {entryId && left && !pass && mayGate && passes.data ? (
              <button type="button" disabled={w.busy} onClick={() => setIssue(true)} className={pbtn('orange', 'mt-4 h-10 w-full text-[0.84rem]')}>
                <FileText size={15} /> Issue gate pass
              </button>
            ) : null}
            {pass && !exited && mayGate ? (
              <button type="button" disabled={w.busy} onClick={() => void letOut()} className={pbtn('orange', 'mt-4 h-10 w-full text-[0.84rem]')}>
                <LogOut size={15} /> {w.busy ? 'Saving…' : 'Let the truck out'}
              </button>
            ) : null}
          </section>

          <Documents trip={trip} pass={pass} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <PBtn href={`${DR.scanOut}?trip=${trip.id}`} variant="outline-orange" className="h-10 text-[0.84rem]">
          <ArrowLeft size={15} /> Back to scan-out
        </PBtn>
        {pass ? (
          <DocButton load={() => gateEntriesRepository.passPdf(pass.passNo)} name={`${pass.passNo}.pdf`} className={pbtn('white', 'h-10 text-[0.84rem]')}>
            <Printer size={15} /> Gate pass PDF
          </DocButton>
        ) : null}
        <span className="hidden flex-1 sm:block" />
        {left ? (
          <PBtn href={`${DR.tracking}?trip=${trip.id}`} variant="orange" className="h-10 w-full text-[0.84rem] sm:w-auto">
            Live tracking <ArrowRight size={15} />
          </PBtn>
        ) : null}
      </div>

      <ReasonDialog
        open={issue}
        title="Issue the outward gate pass"
        sub={`${trip.tripNo} · ${trip.vehicle?.regNo ?? ''}`}
        primary="Issue pass"
        required={false}
        min={3}
        busy={w.busy}
        fieldErrors={w.fieldErrors}
        placeholder="Remarks printed on the pass"
        onClose={() => setIssue(false)}
        onSubmit={async remarks => {
          if (!entryId) return;
          const r = await w.run(k => gateEntriesRepository.outwardPass(entryId, {remarks: remarks || null}, k), {success: 'Outward gate pass issued', reload: refresh, onError: refusal('Could not issue the gate pass', refresh)});
          if (r) {
            setIssue(false);
            refresh();
          }
        }}
      />
    </>
  );
}

/** Links the truck's gate entry to the trip when there is none yet. */
function GateActions({link, entry, seeGate, trip, mayLink, refresh}: {link: {status: string; data?: TripWeighbridge; error?: unknown; retry: () => void}; entry: EntryView | null; seeGate: boolean; trip: TripDetail; mayLink: boolean; refresh: () => void}) {
  const [q, setQ] = useState(trip.vehicle?.regNo ?? '');
  const need = !!link.data && !link.data.gateEntry;
  const list = useLoad(async sig => (need && seeGate && mayLink ? gateEntriesRepository.live({warehouseId: trip.warehouseId, tab: 'AT_GATE', q: q || undefined, limit: 10}, {signal: sig}) : null), [need, seeGate, mayLink, trip.warehouseId, q]);
  const w = useWrite();

  return (
    <Block s={link} h="h-16" className="mt-4">
      {d => {
        if (d.gateEntry)
          return (
            <div className="mt-4 rounded-xl border border-line px-3 py-2.5 text-[0.82rem]">
              <p className="font-semibold">{d.gateEntry.entryNo}</p>
              <p className="text-ink-2">{entry?.statusLabel ?? words(d.gateEntry.status)}</p>
              <p className="text-[0.76rem] text-ink-3">Came in {dt(d.gateEntry.arrivedAt)}</p>
            </div>
          );
        if (!seeGate || !mayLink) return <p className="mt-4 text-[0.82rem] text-ink-3">The gate team has to link the truck&apos;s gate entry to this trip.</p>;
        return (
          <div className="mt-4">
            <p className="text-[0.82rem] font-semibold">Link the truck at the gate</p>
            <SearchBox value={q} onChange={setQ} placeholder="Vehicle number" className="mt-2 w-full" />
            <Block s={list} h="h-14" className="mt-2">
              {l =>
                l?.items.length ? (
                  <ul className="mt-2 space-y-2">
                    {l.items.map(e => (
                      <li key={e.entryId} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[0.8rem]">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{e.vehicleDisplay}</span>
                          <span className="block truncate text-ink-3">
                            {e.entryNo} · {e.statusLabel}
                          </span>
                        </span>
                        <button
                          type="button"
                          disabled={w.busy}
                          onClick={async () => {
                            const r = await w.run(k => repo.linkGateEntry(trip.id, e.entryId, k), {success: 'Gate entry linked to the trip', reload: refresh, onError: refusal('Could not link the gate entry', refresh)});
                            if (r) refresh();
                          }}
                          className="font-semibold text-brand hover:underline disabled:opacity-50">
                          Link
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-[0.8rem] text-ink-3">
                    This truck is not at the gate. Register it as a dispatch trip truck in{' '}
                    <Link href="/gate" className="font-semibold text-brand hover:underline">
                      Gate
                    </Link>{' '}
                    first.
                  </p>
                )
              }
            </Block>
          </div>
        );
      }}
    </Block>
  );
}

function Documents({trip, pass}: {trip: TripDetail; pass: GatePass | null}) {
  const docBtn = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line px-2.5 text-[0.76rem] font-semibold text-brand hover:border-brand disabled:opacity-50';
  return (
    <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
      <h2 className="flex items-center gap-2 text-[1rem] font-bold">
        <Paperclip size={16} className="text-brand" /> Trip Documents
      </h2>
      <div className="mt-4 space-y-3">
        {pass ? (
          <div className="rounded-xl border border-line p-3">
            <p className="truncate text-[0.82rem] font-bold">Gate pass {pass.passNo}</p>
            <DocButton load={() => gateEntriesRepository.passPdf(pass.passNo)} name={`${pass.passNo}.pdf`} className={cn(docBtn, 'mt-2')}>
              <Download size={13} /> PDF
            </DocButton>
          </div>
        ) : null}
        {trip.shipments.map(s => (
          <div key={s.shipmentId} className="rounded-xl border border-line p-3">
            <p className="truncate text-[0.82rem] font-bold">{s.shipment?.shipmentNo ?? 'Shipment'}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <DocButton load={() => dispatchDocsRepository.invoicePdf(s.shipmentId)} name={`${s.shipment?.shipmentNo ?? 'shipment'}-invoice.pdf`} className={docBtn}>
                <Download size={13} /> Invoice
              </DocButton>
              <DocButton load={() => dispatchDocsRepository.challanPdf(s.shipmentId)} name={`${s.shipment?.shipmentNo ?? 'shipment'}-challan.pdf`} className={docBtn}>
                <Download size={13} /> Challan
              </DocButton>
              <Link href={`${DR.invoice}?shipment=${s.shipmentId}`} className={docBtn}>
                All documents
              </Link>
            </div>
          </div>
        ))}
        {!trip.shipments.length && !pass ? <p className="text-[0.84rem] text-ink-3">No documents yet.</p> : null}
      </div>
    </section>
  );
}

const Meta = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="min-w-0">
    <p className="text-[0.74rem] text-ink-2">{k}</p>
    <div className="mt-1.5 text-[0.95rem] font-bold break-words">{v}</div>
  </div>
);

const Row = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="flex items-start justify-between gap-3 text-[0.8rem]">
    <span className="shrink-0 text-ink-2">{k}</span>
    <span className="min-w-0 text-right font-semibold break-words">{v}</span>
  </div>
);

const InfoCard = ({icon, title, children}: {icon: ReactNode; title: string; children: ReactNode}) => (
  <div className="min-w-0 rounded-2xl border border-line p-4">
    <p className="flex items-center gap-2 text-[0.86rem] font-bold">
      <span className="text-brand">{icon}</span> {title}
    </p>
    <div className="mt-3 space-y-2">{children}</div>
  </div>
);
