'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {AlarmClock, ArrowLeft, BadgeCheck, CirclePlus, Copy, Package, Plus, Search, Truck} from 'lucide-react';
import type {PageMeta} from '@/api/types';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {Chip} from '@/components/dashboard/DashKit';
import {ShipmentWizard} from '@/components/gate/ShipmentWizard';
import {EntryStatusCard, GateEmpty, GateKpiCard, RecentActivityCard} from '@/components/gate/GateParts';
import {ApiErrorState, ComingSoon, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {istToday} from '@/lib/dateRange';
import {
  STAGE_TONE,
  TONE_OF,
  dateTimeOf,
  gateShipmentsRepository as repo,
  timeOf,
  type GateActivityItem,
  type GateAppointment,
  type GateSummary,
  type LiveRow,
  type LiveTab,
  type ShipmentRow,
} from '@/repositories/gate-shipments.repository';
import {useCan} from '@/store/shell';
import {toast, useScope} from '@/store';
import type {GateActivity, GateKpi, Slice, StatusTone} from '@/types';

const LIMIT = 10;
type QTab = 'expected' | 'AT_GATE' | 'WEIGHBRIDGE' | 'ON_HOLD' | 'CLEARED' | 'dock';
const TABS: {id: QTab; label: string}[] = [
  {id: 'expected', label: 'Expected'},
  {id: 'AT_GATE', label: 'At Gate'},
  {id: 'WEIGHBRIDGE', label: 'Weighbridge'},
  {id: 'ON_HOLD', label: 'On Hold'},
  {id: 'CLEARED', label: 'Cleared'},
  {id: 'dock', label: 'Dock'},
];
const isLive = (t: QTab): t is Exclude<LiveTab, 'BLOCKED'> => t !== 'expected' && t !== 'dock';

/** One table row, whatever list it came from. */
type QRow = {key: string; vehicle: string; vendor: string; ref: string; arrival: string; status: string; tone: StatusTone; dock: string; action: string; href?: string; shipmentId?: string; highlight?: boolean};

const liveTone = (s: string): StatusTone => (s === 'BLOCKED' || s === 'REJECTED' ? 'red' : s === 'HELD' ? 'amber' : s === 'APPROVED' || s === 'EXITED' ? 'green' : 'blue');
const apptTone: Record<GateAppointment['status'], StatusTone> = {CONFIRMED: 'green', EXPECTED: 'blue', DELAYED: 'red', IN_USE: 'orange', DONE: 'green', CANCELLED: 'grey'};

const fromLive = (r: LiveRow): QRow => ({
  key: r.entryId,
  vehicle: r.vehicleDisplay,
  vendor: r.vendorName ?? '—',
  ref: r.asnRef ?? r.shipmentNo ?? r.entryNo,
  arrival: timeOf(r.arrivedAt),
  status: r.reason ? `${r.statusLabel} · ${r.reason}` : r.statusLabel,
  tone: liveTone(r.status),
  dock: r.bay ?? '—',
  action: r.nextReading === 'GROSS' ? 'Weigh gross' : r.nextReading === 'TARE' ? 'Weigh tare' : 'Open entry',
  href: `/gate/entry?entry=${encodeURIComponent(r.entryId)}`,
});
const fromShipment = (r: ShipmentRow): QRow => ({
  key: r.id,
  vehicle: r.vehicleDisplay ?? '—',
  vendor: r.vendor.name ?? '—',
  ref: r.shipmentNo,
  arrival: dateTimeOf(r.etaAt),
  status: r.delayed ? 'Delayed' : r.stageLabel,
  tone: r.delayed ? 'red' : STAGE_TONE[r.stage],
  dock: r.bay.code ?? '—',
  action: 'Review',
  shipmentId: r.id,
  highlight: r.delayed,
});
const fromAppt = (r: GateAppointment): QRow => ({
  key: r.id,
  vehicle: r.vehicleDisplay ?? '—',
  vendor: r.vendor?.name ?? '—',
  ref: r.asnRef ?? r.ref,
  arrival: r.time,
  status: r.statusLabel,
  tone: apptTone[r.status],
  dock: r.dock.code,
  action: r.action === 'RESCHEDULE' ? 'Reschedule' : 'View',
  href: r.inboundShipmentId ? `/gate/shipments/${r.inboundShipmentId}` : '/gate/dock',
});

function kpisOf(s: GateSummary): GateKpi[] {
  const c = s.cards;
  const pct = c.totalWeighments.delta?.changePct ?? c.totalWeighments.deltaPct;
  const hasDelta = typeof pct === 'number';
  return [
    {id: 'weigh', label: 'Total Weighment', value: fmt(c.totalWeighments.value), tone: 'blue', icon: 'scale', ...(hasDelta ? {strong: `${pct >= 0 ? '+' : ''}${pct}%`, hint: 'vs yesterday', up: pct > 0} : {hint: c.totalWeighments.caption})},
    {id: 'done', label: 'Completed', value: fmt(c.completed.value), tone: 'green', icon: 'check', hint: c.completed.caption},
    {id: 'active', label: 'Active Weighing', value: fmt(c.activeWeighing.value), tone: 'blue', icon: 'chart', hint: c.activeWeighing.caption},
    {id: 'held', label: 'Held', value: fmt(c.held.value), tone: 'red', icon: 'clock', hint: c.held.caption, alert: c.held.value > 0},
  ];
}
const SLICE_TONE: Record<string, StatusTone> = {COMPLETED: 'green', IN_PROGRESS: 'orange', PENDING: 'blue'};

/** Figma "Gate & weighbridge" with the Gate Queue. */
export default function GatePage() {
  const router = useRouter();
  const can = useCan();
  const scope = useScope(s => s.warehouse);
  const wh = scope && scope !== 'all' ? scope : '';
  const [tab, setTab] = useState<QTab>('expected');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [review, setReview] = useState<string | null>(null);
  const [wizard, setWizard] = useState(false);
  const today = istToday();

  useEffect(() => {
    const t = setTimeout(() => (setQ(text.trim()), setPage(1)), 350);
    return () => clearTimeout(t);
  }, [text]);

  const summary = useLoad(sig => (wh ? repo.summary(wh, {signal: sig}) : Promise.resolve(null)), [wh]);
  const mix = useLoad(sig => (wh ? repo.statusMix(wh, undefined, {signal: sig}) : Promise.resolve(null)), [wh]);
  const activity = useKeyset<GateActivityItem>((cursor, sig) => (wh ? repo.activity(wh, cursor, 10, {signal: sig}) : Promise.resolve({items: [], meta: {}})), [wh]);
  const badges = useLoad(
    async sig => {
      if (!wh) return null;
      const [live, counts, dock] = await Promise.all([
        repo.live(wh, {tab: 'AT_GATE', limit: 1}, {signal: sig}),
        repo.counts(wh, {}, {signal: sig}),
        repo.appointments(wh, today, 1, 1, {signal: sig}),
      ]);
      return {...live.counts, expected: counts.expected, dock: dock.meta.total ?? null} as Record<QTab, number | null>;
    },
    [wh, today],
  );
  const list = useLoad(
    async (sig): Promise<{rows: QRow[]; meta: PageMeta} | null> => {
      if (!wh) return null;
      if (isLive(tab)) {
        const r = await repo.live(wh, {tab, q: q || undefined, page, limit: LIMIT}, {signal: sig});
        return {rows: r.items.map(fromLive), meta: r.meta};
      }
      if (tab === 'expected') {
        const r = await repo.shipments(wh, {tab: 'expected', q: q || undefined}, page, LIMIT, {signal: sig});
        return {rows: r.items.map(fromShipment), meta: r.meta};
      }
      const r = await repo.appointments(wh, today, page, LIMIT, {signal: sig});
      return {rows: r.items.map(fromAppt), meta: r.meta};
    },
    [wh, tab, q, page, today],
  );
  const reloadAll = () => (summary.retry(), mix.retry(), activity.reload(), badges.retry(), list.retry());

  const d = summary.data;
  const g = list.data;
  const act = (r: QRow) => (r.shipmentId ? setReview(r.shipmentId) : r.href ? router.push(r.href) : undefined);
  const activityRows: GateActivity[] = activity.items.map(a => ({
    id: a.id,
    vehicle: a.vehicleDisplay || a.entryNo || '—',
    event: a.label,
    time: timeOf(a.at),
    tone: TONE_OF[a.tone],
    chip: a.tag ?? a.entryNo ?? '—',
    kind: a.type === 'GATE_OUT' ? 'out' : 'in',
  }));
  const slices: Slice[] = (mix.data?.segments ?? []).map(s => ({label: s.label, value: s.count, tone: SLICE_TONE[s.key] ?? 'grey'}));
  const operate = can('gate.operate');

  return (
    <div className="space-y-5">
      <div>
        <Link href="/inbound/dashboard" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          <ArrowLeft size={13} /> Back to dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.05rem)] font-semibold tracking-tight">Gate &amp; weighbridge</h1>
            <p className="mt-1 text-[0.86rem] text-ink-3">Every vehicle is identified, checked and timestamped before it enters.</p>
          </div>
          {operate && wh ? (
            <button onClick={() => setWizard(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-[0.88rem] font-medium shadow-[0_6px_20px_-8px_rgba(16,24,40,.25)] transition hover:-translate-y-0.5">
              <CirclePlus size={17} /> New shipment
            </button>
          ) : null}
          <Link href="/gate/asn" className="inline-flex h-11 items-center gap-2 rounded-full bg-surface px-5 text-[0.88rem] font-medium shadow-[0_6px_20px_-8px_rgba(16,24,40,.25)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Review ASN
          </Link>
          <Link href="/gate/entry" className="brand-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.88rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)] transition hover:-translate-y-0.5">
            Gate Entry
          </Link>
        </div>
      </div>

      {!wh ? (
        <EmptyState title="Select a warehouse" body="Pick a warehouse in the switcher above to see its gate." />
      ) : (
        <>
          {summary.status === 'error' && !d ? (
            <ApiErrorState error={summary.error} onRetry={summary.retry} />
          ) : !d ? (
            <PageSkeleton />
          ) : d.emptyState.empty && d.emptyState.scheduledToday === 0 ? (
            <GateEmpty
              kpis={[
                {id: 'entries', label: "Today's entries", value: fmt(d.emptyState.todaysEntries), icon: 'truck', tone: 'blue'},
                {id: 'exit', label: 'Total exit', value: fmt(d.emptyState.totalExit), icon: 'check', tone: 'green'},
                {id: 'progress', label: 'In progress', value: fmt(d.emptyState.inProgress), icon: 'clock', tone: 'orange'},
                {id: 'scheduled', label: 'Scheduled today', value: fmt(d.emptyState.scheduledToday), icon: 'calendar', tone: 'blue'},
              ]}
              onNew={() => (operate ? setWizard(true) : toast.info('Your role cannot create shipments', 'Ask a gate operator to add it.'))}
              onSchedule={() => router.push('/gate/dock')}
            />
          ) : (
            <div className="rise space-y-5">
              <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                {kpisOf(d).map(k => (
                  <GateKpiCard key={k.id} k={k} />
                ))}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                {mix.status === 'error' && !mix.data ? <ApiErrorState error={mix.error} onRetry={mix.retry} /> : <EntryStatusCard slices={slices} />}
                <div className="space-y-2">
                  {activity.status === 'error' && !activity.items.length ? <ApiErrorState error={activity.error} onRetry={activity.reload} /> : <RecentActivityCard rows={activityRows} />}
                  {activity.next ? (
                    <div className="flex justify-center">
                      <Button variant="soft" size="sm" loading={activity.status === 'loading'} onClick={activity.loadMore}>
                        Load more activity
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="flex-1 text-[1.5rem] font-semibold tracking-tight">Gate Queue</h2>
              <label className={cn('flex h-10 w-full items-center gap-2 rounded-md border border-line px-3 text-ink-3 focus-within:border-brand sm:w-[255px]', tab === 'dock' && 'opacity-50')}>
                <Search size={14} />
                <input
                  value={text}
                  disabled={tab === 'dock'}
                  onChange={e => setText(e.target.value)}
                  placeholder={tab === 'dock' ? 'Search is not available for dock' : 'Search by Vehicle No., ASN, Vendor..'}
                  aria-label="Search gate queue"
                  className="min-w-0 flex-1 bg-transparent text-[0.84rem] text-ink outline-none placeholder:text-ink-3"
                />
              </label>
            </div>
            <div role="tablist" aria-label="Queue" className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
              {TABS.map(t => {
                const n = badges.data?.[t.id];
                return (
                  <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => (setTab(t.id), setPage(1))} className={cn('h-9 min-w-max rounded-lg border px-3.5 text-[0.84rem] font-semibold transition', tab === t.id ? 'border-brand bg-brand text-white' : 'border-line text-ink-2 hover:text-ink')}>
                    {t.label}
                    {typeof n === 'number' ? ` (${fmt(n)})` : ''}
                  </button>
                );
              })}
            </div>
            {list.status === 'error' && !g ? (
              <ApiErrorState error={list.error} onRetry={list.retry} className="mt-4" />
            ) : (
              <>
                <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
                  <table className={cn('w-full min-w-[900px] text-left', list.status === 'loading' && 'opacity-60')}>
                    <thead>
                      <tr className="bg-surface-2 text-[0.82rem] font-semibold text-ink-2">
                        {['Vehicle No.', 'Vendor', tab === 'expected' ? 'Shipment No.' : 'ASN / Ref', tab === 'expected' ? 'ETA' : tab === 'dock' ? 'Slot' : 'Arrival Time', 'Status', 'Dock', 'Actions'].map(h => (
                          <th key={h} className="px-3 py-3.5">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(g?.rows ?? []).map(r => (
                        <tr key={r.key} className={cn('border-t border-line text-[0.88rem]', r.highlight && 'bg-orange-soft/40')}>
                          <td className="px-3 py-3 font-bold whitespace-nowrap">{r.vehicle}</td>
                          <td className="px-3 py-3">{r.vendor}</td>
                          <td className="px-3 py-3 text-ink-2">{r.ref}</td>
                          <td className="px-3 py-3 whitespace-nowrap">{r.arrival}</td>
                          <td className="px-3 py-3">
                            <Chip tone={r.tone} className="!rounded-full !text-[0.76rem] tracking-wide">
                              {r.status}
                            </Chip>
                          </td>
                          <td className="px-3 py-3 font-semibold">{r.dock}</td>
                          <td className="px-3 py-3">
                            <button onClick={() => act(r)} className="inline-flex h-8 items-center gap-1 rounded-md border border-line px-2.5 text-[0.82rem] font-semibold whitespace-nowrap text-[#a6300c] hover:border-brand dark:text-orange">
                              {r.action} →
                            </button>
                          </td>
                        </tr>
                      ))}
                      {g && g.rows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-ink-2">
                            {q ? 'No vehicles match.' : 'No vehicles in this list.'}
                          </td>
                        </tr>
                      ) : null}
                      {!g ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-ink-3">
                            Loading…
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                <Pager meta={g?.meta} page={page} limit={LIMIT} onPage={setPage} loading={list.status === 'loading'} rowsShown={g?.rows.length} />
              </>
            )}
          </section>
        </>
      )}

      <ShipmentDialog
        id={review}
        canOperate={operate}
        onClose={() => setReview(null)}
        onOpen={id => (setReview(null), router.push(`/gate/shipments/${id}`))}
        onArrive={id => (setReview(null), router.push(`/gate/entry?shipment=${encodeURIComponent(id)}`))}
      />
      {wizard ? (
        <ShipmentWizard
          open
          onClose={() => setWizard(false)}
          onSaved={s => {
            setWizard(false);
            reloadAll();
            router.push(`/gate/shipments/${s.id}`);
          }}
        />
      ) : null}
    </div>
  );
}

/** Expected row → shipment information + manifest (GET gate/shipments/{id}). */
function ShipmentDialog({id, canOperate, onClose, onOpen, onArrive}: {id: string | null; canOperate: boolean; onClose: () => void; onOpen: (id: string) => void; onArrive: (id: string) => void}) {
  const res = useLoad(sig => (id ? repo.get(id, {signal: sig}) : Promise.resolve(null)), [id]);
  const s = res.data && res.data.id === id ? res.data : null;
  return (
    <Modal open={!!id} onClose={onClose} label="Shipment information" className="max-w-[1100px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-5 sm:p-7">
        {res.status === 'error' && !s ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !s ? (
          <PageSkeleton />
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <Truck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.15rem] font-semibold">Shipment Information</h3>
                  <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.84rem] font-bold text-[#c2410c] dark:text-orange">{s.shipmentNo}</span>
                </div>
                <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <Info k="Recipient / Facility" v={s.warehouse.name ?? '—'} sub={s.vendor.name ? `From ${s.vendor.name}` : undefined} />
                  <Info
                    k="Purchase Order Number"
                    v={
                      s.poNo ?? s.poRef ? (
                        <span className="inline-flex items-center gap-1">
                          {s.poNo ?? s.poRef}
                          <button aria-label="Copy PO number" onClick={() => (navigator.clipboard?.writeText(s.poNo ?? s.poRef ?? ''), toast.success('Copied', s.poNo ?? s.poRef ?? ''))} className="text-ink-2 hover:text-brand">
                            <Copy size={14} />
                          </button>
                        </span>
                      ) : (
                        '—'
                      )
                    }
                    sub={s.purposeLabel}
                  />
                  <Info
                    k="Expected Arrival Window"
                    v={dateTimeOf(s.etaAt)}
                    sub={
                      s.etaWithinMins !== null ? (
                        <span className="inline-flex items-center gap-1 font-medium text-brand">
                          <AlarmClock size={13} /> ETA within {s.etaWithinMins} mins
                        </span>
                      ) : s.delayed ? (
                        <span className="font-medium text-red">Delayed</span>
                      ) : undefined
                    }
                  />
                  <Info
                    k="Vehicle Type & Registration"
                    v={
                      <>
                        <span className="mr-2 rounded bg-surface-2 px-1.5 py-0.5 text-[0.86rem] font-medium">{s.transportTypeLabel}</span>
                        {s.vehicleDisplay ?? s.plannedVehicleRegNo ?? '—'}
                      </>
                    }
                    sub={s.tareOnRecord ? `Tare on record: ${fmt(s.tareOnRecord.kg)} kg (${s.tareOnRecord.entryNo})` : 'No tare on record'}
                  />
                  <Info k="Authorized Driver" v={s.plannedDriver.name ?? '—'} sub={s.plannedDriver.mobile ? `Mobile: ${s.plannedDriver.mobile}` : undefined} />
                  <Info k="Assigned Intake Location" v={s.bay.code ? `Bay ${s.bay.code}` : '—'} sub={s.stageHint} />
                </div>
              </section>
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <BadgeCheck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.15rem] font-semibold">Document Verification</h3>
                  <span className={cn('rounded-md px-2 py-1 text-[0.84rem] font-bold text-white', s.docsReady.total > 0 && s.docsReady.verified >= s.docsReady.total ? 'bg-green' : 'bg-red')}>
                    {s.docsReady.verified}/{s.docsReady.total} verified
                  </span>
                </div>
                <p className="mt-3 flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-2">
                  Documents are checked by the gate at entry. Processed via OCR <ComingSoon />
                </p>
                <p className="mt-3 text-[0.88rem] text-ink-2">Open the shipment to attach or review its documents.</p>
              </section>
            </div>
            <section className="mt-4 rounded-2xl border border-line p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                  <Package size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[1.15rem] font-semibold">Products Manifest</h3>
                  <p className="text-[0.86rem] text-ink-2">Line items expected on the vehicle</p>
                </div>
                <span className="rounded-full bg-surface-2 px-3 py-1 text-[0.84rem] font-medium">
                  {s.totals.lineCount} Product Line{s.totals.lineCount === 1 ? '' : 's'}
                </span>
              </div>
              <div className="thin-scroll mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="bg-surface-2 text-[0.78rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
                      {['Product Desc', 'SKU Code', 'Quantity', 'Packs', 'Declared Net WT'].map(h => (
                        <th key={h} className="px-3 py-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {s.lines.map(l => (
                      <tr key={l.lineNo} className="text-[0.92rem]">
                        <td className="px-3 py-4">{l.name ?? '—'}</td>
                        <td className="px-3 py-4">
                          <span className="rounded bg-surface-2 px-1.5 py-0.5">{l.sku ?? '—'}</span>
                        </td>
                        <td className="px-3 py-4 text-[1.15rem] font-semibold">{fmt(l.expectedQty)}</td>
                        <td className="px-3 py-4 text-ink-2">{l.packLabel ?? '—'}</td>
                        <td className="px-3 py-4">
                          {l.declaredNetKg === null ? (
                            '—'
                          ) : (
                            <>
                              <b>{fmt(l.declaredNetKg)} kg</b> <span className="text-[0.82rem] text-ink-2">({l.declaredNetMt})</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-right text-[0.9rem] text-ink-2">
                Total Units: <b className="text-[1.15rem] text-ink">{fmt(s.totals.totalUnits)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.15rem] text-ink">{s.totals.estimatedWeightMt ?? '—'}</b>
              </p>
            </section>
            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button onClick={() => onOpen(s.id)} className="h-12 rounded-lg bg-surface-2 px-8 font-semibold tracking-wide text-ink-2 hover:bg-muted">
                Open shipment
              </button>
              {canOperate && s.stage === 'EXPECTED' ? (
                <button onClick={() => onArrive(s.id)} className="h-12 rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-14 text-[1.05rem] font-semibold text-white hover:brightness-105">
                  Vehicle Gate Arrive
                </button>
              ) : s.activeEntryId ? (
                <Link href={`/gate/entry?entry=${encodeURIComponent(s.activeEntryId)}`} className="inline-flex h-12 items-center rounded-lg bg-[linear-gradient(180deg,#ff5a14,#f04b0a)] px-10 text-[1.05rem] font-semibold text-white hover:brightness-105">
                  Open gate entry
                </Link>
              ) : null}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

const Info = ({k, v, sub}: {k: string; v: ReactNode; sub?: ReactNode}) => (
  <div>
    <p className="text-[0.8rem] font-semibold tracking-[0.04em] text-ink uppercase">{k}</p>
    <p className="mt-0.5 text-[1.02rem] font-semibold">{v}</p>
    {sub ? <p className="text-[0.88rem] text-ink-2">{sub}</p> : null}
  </div>
);
