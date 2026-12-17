'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {AsnDialog, type AsnDialogKind, type AsnDialogState} from '@/components/gate/asn/AsnDialogs';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {Banner, CellPill, DetailRows, GateHeader, GateTabs, Panel, StatTile} from '@/components/inbound/InboundParts';
import {AsnReviewModal} from '@/components/inbound/AsnReviewModal';
import {ApiErrorState, EmptyState, Pager, PageSkeleton} from '@/components/ui/ApiStates';
import {Badge, Button} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {
  ACTION_LABEL,
  ASN_TABS,
  BANNER_TONE,
  NOT_SENT,
  asnTone,
  canConvert,
  canMatch,
  dash,
  dateTime,
  gateAsnRepository as repo,
  isOpen,
  kg,
  type Asn,
  type AsnTab,
  type ConvertResult,
} from '@/repositories/gate-asn.repository';
import {useScope} from '@/store';
import {useCan} from '@/store/shell';

const LIMIT = 10;
const pill = 'inline-flex h-9 items-center rounded-lg border px-3 text-[0.86rem] font-semibold transition';
const input = 'h-9 rounded-lg border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';

/** Figma W5.12 "ASN Submitted" (D-78 tabs, hold, reminder, correction). */
export default function VendorAsnPage() {
  const router = useRouter();
  const can = useCan();
  const scoped = useScope(s => s.warehouse);
  const wid = scoped && scoped !== 'all' ? scoped : '';
  const [tab, setTab] = useState<AsnTab>('ALL');
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AsnDialogState>(null);
  const [review, setReview] = useState<string | null>(null);
  const [created, setCreated] = useState<ConvertResult | null>(null);

  const list = useLoad(signal => (wid ? repo.list({warehouseId: wid, tab, q: term, from, to, page, limit: LIMIT}, {signal}) : Promise.resolve(null)), [wid, tab, term, from, to, page]);
  const summary = useLoad(signal => (wid ? repo.summary(wid, undefined, {signal}) : Promise.resolve(null)), [wid]);
  const reload = () => (list.retry(), summary.retry());
  const rows = list.data?.items ?? [];
  const a = rows.find(r => r.id === sel) ?? rows[0];
  const s = summary.data;
  const operate = can('gate.operate');
  const approve = can('gate.approve');
  const open = (kind: AsnDialogKind, asn: Asn) => (setSel(asn.id), setDialog({kind, asn}));
  const resetPage = () => setPage(1);

  const act = (r: Asn) => {
    setSel(r.id);
    if (r.action === 'MATCH_PO' && operate && canMatch(r)) return setDialog({kind: 'match', asn: r});
    if (r.action === 'REVIEW') return setReview(r.id);
    if (r.action === 'SHIPMENT') return router.push(`/inbound/shipments/${encodeURIComponent(r.id)}`);
    document.getElementById('asn-detail')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  return (
    <div className="space-y-5">
      <GateHeader code="W5.12" title="ASN Submitted" subtitle="Receive advance shipping notices and match them to purchase orders and shipments.">
        {wid && operate ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setDialog({kind: 'poRemind', warehouseId: wid})}>
              Remind vendor (PO)
            </Button>
            <Button onClick={() => setDialog({kind: 'record', warehouseId: wid})}>Record ASN</Button>
          </div>
        ) : null}
      </GateHeader>
      <GateTabs />
      {!wid ? (
        <Panel>
          <EmptyState title="Select a warehouse" body="Choose a warehouse in the top bar to see its advance shipping notices." />
        </Panel>
      ) : list.status === 'error' && !list.data ? (
        <ApiErrorState error={list.error} onRetry={list.retry} />
      ) : !list.data ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatTile label="ASN received" value={s ? s.received.value : '—'} hint={s?.received.caption ?? 'Today'} />
            <StatTile label="Matched" value={s ? s.matched.value : '—'} hint={s?.matched.caption ?? 'PO validated'} tone="green" />
            <StatTile label="Unmatched" value={s ? s.unmatched.value : '—'} hint={s?.unmatched.caption ?? 'Review required'} tone="amber" />
            <StatTile label="Verified" value={s ? s.verified.value : '—'} hint={s?.verified.caption ?? 'Ready for gate entry'} tone="green" />
          </div>

          <Panel>
            <h2 className="mb-4 text-[1.2rem] font-semibold">Incoming advance shipping notices</h2>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {ASN_TABS.map(t => (
                <button key={t.value} onClick={() => (setTab(t.value), resetPage())} aria-pressed={tab === t.value} className={cn(pill, tab === t.value ? 'border-brand bg-brand/10 text-brand' : 'border-line bg-surface hover:border-brand')}>
                  {t.label}
                </button>
              ))}
              <form className="ml-auto flex flex-wrap items-center gap-2" onSubmit={e => (e.preventDefault(), setTerm(search.trim()), resetPage())}>
                <input value={search} onChange={e => setSearch(e.target.value)} maxLength={60} placeholder="Search ASN, vendor, PO, vehicle" aria-label="Search ASNs" className={cn(input, 'w-60')} />
                <input type="date" value={from} max={to || undefined} onChange={e => (setFrom(e.target.value), resetPage())} aria-label="From" className={input} />
                <input type="date" value={to} min={from || undefined} onChange={e => (setTo(e.target.value), resetPage())} aria-label="To" className={input} />
              </form>
            </div>
            {rows.length === 0 ? (
              <EmptyState title="No ASNs" body="No advance shipping notice matches these filters." />
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[860px] border-separate border-spacing-y-2 text-left">
                  <thead>
                    <tr className="text-[0.78rem] font-semibold text-ink-2 uppercase [&>th]:bg-blue-soft/80 [&>th]:px-2 [&>th]:py-3 [&>th:first-child]:rounded-l-lg [&>th:last-child]:rounded-r-lg">
                      <th>ASN ID</th>
                      <th>Vendor</th>
                      <th>Purchase order</th>
                      <th>ETA</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={r.id} onClick={() => setSel(r.id)} aria-selected={a?.id === r.id} className={cn('cursor-pointer [&>td]:border-y [&>td]:border-line [&>td]:px-2 [&>td]:py-2 [&>td:first-child]:rounded-l-lg [&>td:first-child]:border-l [&>td:last-child]:rounded-r-lg [&>td:last-child]:border-r', i % 2 ? '[&>td]:bg-surface-2/60' : '', a?.id === r.id && '[&>td]:border-brand/40')}>
                        <td>
                          <CellPill>{r.asnRef}</CellPill>
                        </td>
                        <td>
                          <CellPill>{dash(r.vendor.name)}</CellPill>
                        </td>
                        <td>
                          <CellPill>{dash(r.poRef)}</CellPill>
                        </td>
                        <td>
                          <CellPill>{r.arrivalWindow}</CellPill>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            <Badge tone={asnTone(r)}>{r.statusLabel}</Badge>
                            {r.hold.active ? <Badge tone="red">On hold</Badge> : null}
                            {r.correction ? <Badge tone="amber">Correction</Badge> : null}
                            {r.documentState !== 'READY' ? <Badge tone="grey">{r.documentStateLabel}</Badge> : null}
                          </div>
                        </td>
                        <td>
                          <button onClick={e => (e.stopPropagation(), act(r))} className="inline-flex h-10 min-w-[104px] items-center justify-center rounded-[10px] bg-surface-2 px-4 text-[0.92rem] font-semibold transition hover:bg-muted">
                            {ACTION_LABEL[r.action]}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pager meta={list.data.meta} page={page} limit={LIMIT} onPage={setPage} rowsShown={rows.length} loading={list.status === 'loading'} />
          </Panel>

          {a ? (
            <Panel>
              <div id="asn-detail" className="scroll-mt-24">
                <h2 className="text-[1.3rem] font-semibold">
                  {a.asnRef} · {dash(a.vendor.name)}
                </h2>
                <p className="text-[0.9rem] text-ink-2">{a.restockRequestId ? 'Advance shipping notice linked to a purchase order.' : 'Advance shipping notice not yet matched to a purchase order.'}</p>
              </div>
              <div className="mt-4 grid gap-x-6 gap-y-2.5 md:grid-cols-2 md:pr-[4%]">
                <DetailRows
                  rows={[
                    ['PO number', dash(a.poRef)],
                    ['Expected units', a.expectedUnitsLabel],
                    ['Declared weight', kg(a.declaredNetKg)],
                    ['Documents', a.documentStateLabel],
                  ]}
                />
                <DetailRows
                  rows={[
                    ['Arrival window', a.arrivalWindow],
                    ['Vehicle', dash(a.vehicleDisplay)],
                    ['Dock appointment', dash(a.dock.code ?? (a.dock.bookingId ? 'Booked' : null))],
                    ['Reminders', a.reminder.count ? `${a.reminder.count} · last ${dateTime(a.reminder.lastAt)} · not sent to the vendor yet` : '—'],
                  ]}
                />
              </div>
              <div className="mt-4 space-y-3">
                {a.hold.active ? (
                  <Banner tone="red" title={`On hold · ${dash(a.hold.reasonLabel)}`}>
                    {a.hold.note ?? 'No shipment can be created from this ASN until the hold is released.'} · since {dateTime(a.hold.at)}
                  </Banner>
                ) : null}
                {a.correction ? (
                  <Banner tone="amber" title="Correction requested from the vendor">
                    {dash(a.correction.note)} · {dateTime(a.correction.requestedAt)} · {NOT_SENT}. Match the PO again once the vendor confirms.
                  </Banner>
                ) : null}
                <Banner tone={BANNER_TONE[a.matchBanner.tone]} title={a.matchBanner.title}>
                  {a.matchBanner.text}
                </Banner>
              </div>
            </Panel>
          ) : null}

          {a ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button variant="ghost" className="!text-ink" href={`/inbound/shipments/${encodeURIComponent(a.id)}`}>
                Consignment timeline
              </Button>
              <Button variant="ghost" className="!text-ink" onClick={() => setReview(a.id)}>
                Review ASN
              </Button>
              {approve && isOpen(a) ? (
                a.hold.active ? (
                  <Button variant="outline" onClick={() => open('release', a)}>
                    Release hold
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => open('hold', a)}>
                    Place on hold
                  </Button>
                )
              ) : null}
              {operate && isOpen(a) ? (
                <>
                  <Button variant="outline" onClick={() => open('remind', a)}>
                    Remind vendor
                  </Button>
                  <Button variant="outline" onClick={() => open('correction', a)}>
                    Request correction
                  </Button>
                  {!a.hold.active && !a.correction ? (
                    <Button variant="outline" onClick={() => open('link', a)}>
                      Link to shipment
                    </Button>
                  ) : null}
                </>
              ) : null}
              {operate && canMatch(a) ? (
                <Button variant="outline" onClick={() => open('match', a)}>
                  Match ASN to PO
                </Button>
              ) : null}
              {operate ? (
                <Button disabled={!canConvert(a)} onClick={() => open('convert', a)}>
                  Create shipment
                </Button>
              ) : null}
              {a.convertedUnits > 0 ? <Button href={`/gate/entry?asn=${encodeURIComponent(a.id)}`}>Continue at gate entry</Button> : null}
            </div>
          ) : null}
        </div>
      )}

      <AsnDialog state={dialog} onClose={() => setDialog(null)} onDone={reload} onConverted={setCreated} />
      <FieldModal
        open={!!created}
        title="Shipment created"
        sub="The shipment is expected at the gate. Check the vehicle in at gate entry when it arrives."
        primary="Continue at gate entry"
        onClose={() => setCreated(null)}
        onPrimary={() => created && router.push(`/gate/entry?asn=${encodeURIComponent(created.asn.id)}`)}>
        {created ? (
          <>
            <FlowField label="Shipment">{created.shipment.shipmentNo}</FlowField>
            <FlowField label="Vendor">{dash(created.asn.vendor.name)}</FlowField>
            <FlowField label="PO">{dash(created.asn.poRef)}</FlowField>
            <FlowField label="ASN">{`${created.asn.asnRef} · ${created.asn.statusLabel} (${created.asn.convertedUnits}/${created.asn.expectedUnits} units)`}</FlowField>
            <p className="text-[0.88rem] text-ink-2">
              <Link href={`/inbound/shipments/${encodeURIComponent(created.asn.id)}`} className="underline hover:text-brand">
                Open the consignment timeline
              </Link>
            </p>
          </>
        ) : null}
      </FieldModal>
      <AsnReviewModal id={review} onClose={() => setReview(null)} onChanged={reload} />
    </div>
  );
}
